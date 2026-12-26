// Turns an Imgur page link (imgur.com/abc1234) into the direct image link.
export function imageLink(raw: string) {
  const value = raw.trim();
  const page = value.match(/^https:\/\/(?:www\.|m\.)?imgur\.com\/([A-Za-z0-9]{5,8})\/?$/);
  return page ? `https://i.imgur.com/${page[1]}.jpg` : value;
}
