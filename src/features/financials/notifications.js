export function describeNotifications(notifications) {
  if (!notifications) return null;
  const parts = [];
  if (notifications.sms.attempted > 0) {
    parts.push(notifications.sms.failed > 0
      ? `SMS: ${notifications.sms.sent}/${notifications.sms.attempted} sent`
      : `SMS sent (${notifications.sms.sent})`);
  }
  if (notifications.email.attempted > 0) {
    parts.push(notifications.email.failed > 0
      ? `Email: ${notifications.email.sent}/${notifications.email.attempted} sent`
      : `Email sent (${notifications.email.sent})`);
  }
  if (parts.length === 0) return 'No parent phone/email on file — no receipt was sent.';
  return parts.join(' · ');
}
