/**
 * Throw unless the signed-in user is the owner of the given account
 */
export function requireSelf(user, uid) {
  if (!user) {
    throw new Error('Authentication required');
  }
  if (user.uid !== uid) {
    throw new Error('Not allowed to modify another user');
  }
}

/**
 * Throw unless the signed-in user is listed in ADMIN_UIDS
 * (comma-separated Firebase UIDs; nobody is an admin when it is unset)
 */
export function requireAdmin(user) {
  if (!user) {
    throw new Error('Authentication required');
  }
  const adminUids = (process.env.ADMIN_UIDS || '')
    .split(',')
    .map(uid => uid.trim())
    .filter(Boolean);
  if (!adminUids.includes(user.uid)) {
    throw new Error('Admin access required');
  }
}
