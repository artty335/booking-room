// API responses go to the browser; the booking owner's LINE user id (used
// only server-side for push messages) must not ride along with them.
type WithUser = { user: { id: string; displayName: string; lineUserId?: string } };

export function toPublicBooking<T extends WithUser>(booking: T) {
  const { lineUserId: _omit, ...user } = booking.user;
  void _omit;
  return { ...booking, user };
}
