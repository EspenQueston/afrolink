import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  getMemoryStore,
  isEmailUsedByRegularOrPartner,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { passwordSchema, z } from '@afrolink/schemas';
import { hashInviteToken, hashStaffPassword } from '@/lib/team-invitations';

const acceptSchema = z.object({
  token: z.string().trim().min(20).max(200),
  password: passwordSchema,
  displayName: z.string().trim().min(2).max(120).optional()
});

function findPendingInvitation(rawToken: string) {
  syncMemoryStoreFromDisk();
  const store = getMemoryStore();
  const tokenHash = hashInviteToken(rawToken);
  for (const inv of store.staffInvitations.values()) {
    if (inv.tokenHash === tokenHash) return inv;
  }
  return null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get('token') ?? '';
  if (!token || token.length < 20) {
    return NextResponse.json({ error: 'INVALID_TOKEN', message: 'Invalid invitation link.' }, { status: 400 });
  }
  const inv = findPendingInvitation(token);
  if (!inv) {
    return NextResponse.json({ error: 'NOT_FOUND', message: 'Invitation not found.' }, { status: 404 });
  }
  if (inv.status !== 'pending') {
    return NextResponse.json(
      { error: 'INVITATION_USED', message: `This invitation has already been ${inv.status}.` },
      { status: 410 }
    );
  }
  if (Date.parse(inv.inviteExpiresAt) <= Date.now()) {
    return NextResponse.json(
      { error: 'INVITATION_EXPIRED', message: 'This invitation link has expired.' },
      { status: 410 }
    );
  }
  return NextResponse.json({
    email: inv.email,
    displayName: inv.displayName,
    roleKey: inv.roleKey,
    inviteExpiresAt: inv.inviteExpiresAt
  });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'INVALID_JSON', message: 'Invalid request body.' }, { status: 400 });
  }
  const parsed = acceptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'VALIDATION_ERROR',
        message: 'Password must be at least 10 characters with uppercase, lowercase, and a digit.'
      },
      { status: 400 }
    );
  }

  const inv = findPendingInvitation(parsed.data.token);
  if (!inv || inv.status !== 'pending' || Date.parse(inv.inviteExpiresAt) <= Date.now()) {
    return NextResponse.json(
      { error: 'INVALID_INVITATION', message: 'This invitation link is invalid or expired.' },
      { status: 410 }
    );
  }

  // Re-check strict mutual exclusion before activation
  if (isEmailUsedByRegularOrPartner(inv.email)) {
    return NextResponse.json(
      {
        error: 'EMAIL_USED_BY_USER_OR_PARTNER',
        message: 'This email is already registered as a platform user or partner.'
      },
      { status: 409 }
    );
  }

  const store = getMemoryStore();
  const nowIso = new Date().toISOString();
  const userId = crypto.randomUUID();
  const finalName = parsed.data.displayName?.trim() || inv.displayName;

  store.profiles.set(userId, {
    id: userId,
    email: inv.email,
    displayName: finalName,
    preferredLocale: 'en',
    countryCode: null,
    avatarUrl: null,
    phoneE164: null,
    preferredChannel: 'email',
    notificationPreferences: {},
    isBlocked: false,
    deletionRequestedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso
  });

  const roleSet = new Set([inv.roleKey]);
  store.staffRolesByUser.set(userId, roleSet);
  store.staffRoleExpirations.set(`${userId}:${inv.roleKey}`, inv.accessExpiresAt);

  const cred = hashStaffPassword(parsed.data.password);
  store.staffCredentials.set(inv.email.toLowerCase(), {
    salt: cred.salt,
    hash: cred.hash,
    updatedAt: nowIso
  });

  inv.status = 'accepted';
  inv.acceptedUserId = userId;
  inv.updatedAt = nowIso;

  store.auditLogs.unshift({
    id: crypto.randomUUID(),
    actorId: userId,
    actorRole: inv.roleKey,
    action: 'team.invitation_accepted',
    resourceType: 'staff_invitation',
    resourceId: inv.id,
    requestId: crypto.randomUUID(),
    ipTruncated: null,
    beforeRedacted: { status: 'pending' },
    afterRedacted: { status: 'accepted', email: inv.email, roleKey: inv.roleKey, userId },
    createdAt: nowIso
  });
  persistMemoryStoreToDisk();

  return NextResponse.json(
    {
      activated: true,
      email: inv.email,
      roleKey: inv.roleKey,
      signInPath: '/auth/sign-in'
    },
    { status: 201 }
  );
}
