// Turns an axios error into a message a user can actually act on, instead of
// a generic "failed" fallback — distinguishes "you typed something wrong"
// (backend validation message) from "the network/server let you down"
// (no connection, timed out, session expired, server crashed).
export function getErrorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (!err) return fallback;

  if (!err.response) {
    if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
      return 'The request timed out. Check your connection and try again.';
    }
    return "Couldn't reach the server. Check your internet connection and try again.";
  }

  const { status, data } = err.response;

  if (data?.error) return data.error;

  if (status === 401) return 'Your session has expired. Please sign in again.';
  if (status === 403) return "You don't have permission to do that.";
  if (status === 404) return 'That item could not be found — it may have been deleted.';
  if (status === 409) return 'That conflicts with an existing record.';
  if (status >= 500) return "Something went wrong on our end. Please try again in a moment.";

  return fallback;
}
