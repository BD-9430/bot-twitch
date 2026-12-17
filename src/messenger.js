let _sendMessage = null;
let _sendAnnouncement = null;

export function registerMessenger(sendMessage, sendAnnouncement) {
  _sendMessage = sendMessage;
  _sendAnnouncement = sendAnnouncement;
}

export async function sendMessage(channelName, text, replyParentMessageId = null) {
  if (_sendMessage) return _sendMessage(channelName, text, replyParentMessageId);
}

export async function sendAnnouncement(channelName, text, color = 'primary') {
  if (_sendAnnouncement) return _sendAnnouncement(channelName, text, color);
}
