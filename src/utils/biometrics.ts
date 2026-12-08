export interface BiometricCredentialRecord {
  credentialId: string;
  targetType: 'member' | 'admin';
  memberId?: string;
  memberName: string;
  memberRole?: 'leader' | 'trainer' | 'admin';
  deviceLabel: string;
  createdAt: string;
}

const STORAGE_KEY = 'unity_biometric_creds_v1';

export function isBiometricSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    typeof navigator.credentials !== 'undefined' &&
    typeof navigator.credentials.create === 'function' &&
    typeof navigator.credentials.get === 'function'
  );
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Browser Device';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'Android Device';
  if (/iPhone/i.test(ua)) return 'iPhone Touch/Face ID';
  if (/iPad/i.test(ua)) return 'iPad Biometrics';
  if (/Mac/i.test(ua)) return 'Mac Touch ID';
  if (/Windows/i.test(ua)) return 'Windows Hello';
  return 'Web Device';
}

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(base64url: string): ArrayBuffer {
  const base64 = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function getRegisteredCredentials(): BiometricCredentialRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveRegisteredCredentials(list: BiometricCredentialRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function getMemberLocalCredential(memberId: string): BiometricCredentialRecord | undefined {
  return getRegisteredCredentials().find(
    (c) => c.targetType === 'member' && c.memberId === memberId
  );
}

export function getAdminLocalCredential(): BiometricCredentialRecord | undefined {
  return getRegisteredCredentials().find((c) => c.targetType === 'admin');
}

export function getLocalCredentialsForMode(mode: 'user' | 'admin'): BiometricCredentialRecord[] {
  const all = getRegisteredCredentials();
  if (mode === 'admin') {
    return all.filter((c) => c.targetType === 'admin');
  }
  return all.filter((c) => c.targetType === 'member' && !!c.memberId);
}

export function removeLocalBiometricCredential(
  targetType: 'member' | 'admin',
  memberId?: string
): void {
  const existing = getRegisteredCredentials();
  const filtered = existing.filter((c) => {
    if (targetType === 'admin') return c.targetType !== 'admin';
    return !(c.targetType === 'member' && c.memberId === memberId);
  });
  saveRegisteredCredentials(filtered);
}

function mapBiometricError(err: unknown): string {
  const inIframe = typeof window !== 'undefined' && window.self !== window.top;
  if (err && typeof err === 'object' && 'name' in err) {
    const name = String((err as { name: string }).name);
    if (name === 'SecurityError' || (name === 'NotAllowedError' && inIframe)) {
      return 'Fingerprint requires a direct browser tab or installed app (blocked inside embedded preview).';
    }
    if (name === 'NotAllowedError') {
      return 'Fingerprint scan was cancelled or timed out.';
    }
    if (name === 'NotSupportedError') {
      return 'Device biometric hardware is unavailable on this browser.';
    }
    if (name === 'InvalidStateError') {
      return 'A fingerprint credential is already registered on this device.';
    }
  }
  return 'Biometric verification failed. Please try again or use your PIN.';
}

export async function registerBiometricCredential(params: {
  targetType: 'member' | 'admin';
  memberId?: string;
  memberName: string;
  memberRole?: 'leader' | 'trainer' | 'admin';
}): Promise<BiometricCredentialRecord> {
  if (!isBiometricSupported()) {
    throw new Error('Fingerprint authentication is not supported on this browser.');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const userKey =
    params.targetType === 'admin' ? 'unity-admin-console' : `unity-member-${params.memberId}`;
  const userIdBytes = new TextEncoder().encode(userKey);

  const rpHostname =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : undefined;

  const publicKey: PublicKeyCredentialCreationOptions = {
    challenge,
    rp: {
      name: 'Unity Earning Portal',
      ...(rpHostname ? { id: rpHostname } : {}),
    },
    user: {
      id: userIdBytes,
      name:
        params.targetType === 'admin'
          ? 'Admin Console'
          : `${params.memberName} (${params.memberRole === 'trainer' ? 'Trainer' : 'Leader'})`,
      displayName: params.memberName,
    },
    pubKeyCredParams: [
      { alg: -7, type: 'public-key' },
      { alg: -257, type: 'public-key' },
    ],
    authenticatorSelection: {
      authenticatorAttachment: 'platform',
      userVerification: 'required',
      residentKey: 'preferred',
      requireResidentKey: false,
    },
    timeout: 60000,
    attestation: 'none',
  };

  try {
    const credential = (await navigator.credentials.create({
      publicKey,
    })) as PublicKeyCredential | null;

    if (!credential) {
      throw new Error('No biometric credential returned by device.');
    }

    const credentialId = bufferToBase64Url(credential.rawId);
    const record: BiometricCredentialRecord = {
      credentialId,
      targetType: params.targetType,
      memberId: params.memberId,
      memberName: params.memberName,
      memberRole: params.memberRole,
      deviceLabel: getDeviceLabel(),
      createdAt: new Date().toISOString(),
    };

    const existing = getRegisteredCredentials().filter((c) => {
      if (params.targetType === 'admin') return c.targetType !== 'admin';
      return !(c.targetType === 'member' && c.memberId === params.memberId);
    });
    saveRegisteredCredentials([record, ...existing]);

    return record;
  } catch (err) {
    throw new Error(mapBiometricError(err));
  }
}

export async function authenticateBiometric(
  mode: 'user' | 'admin'
): Promise<BiometricCredentialRecord> {
  if (!isBiometricSupported()) {
    throw new Error('Fingerprint authentication is not supported on this browser.');
  }

  const candidates = getLocalCredentialsForMode(mode);
  if (candidates.length === 0) {
    throw new Error(
      mode === 'admin'
        ? 'No Admin fingerprint registered on this device. Enable it in Admin Settings.'
        : 'No Member fingerprint registered on this device. Enable it inside your Member ID.'
    );
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const rpHostname =
    typeof window !== 'undefined' && window.location.hostname
      ? window.location.hostname
      : undefined;

  const allowCredentials: PublicKeyCredentialDescriptor[] = candidates.map((c) => ({
    id: base64UrlToBuffer(c.credentialId),
    type: 'public-key',
    transports: ['internal'],
  }));

  try {
    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge,
        ...(rpHostname ? { rpId: rpHostname } : {}),
        allowCredentials,
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      throw new Error('Fingerprint verification did not complete.');
    }

    const matchedId = bufferToBase64Url(assertion.rawId);
    const matchedRecord =
      candidates.find((c) => c.credentialId === matchedId) || candidates[0];

    return matchedRecord;
  } catch (err) {
    if (err instanceof Error && err.message.includes('registered on this device')) {
      throw err;
    }
    throw new Error(mapBiometricError(err));
  }
}
