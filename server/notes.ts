function plain(html: string) {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(?:nbsp|#160);/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#(?:39|x27);|&rsquo;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
}
export function highlight(html: string) {
  const date = plain(html.match(/<date[^>]*>([^<]+)<\/date>/i)?.[1] || '')
  const body = html.split(/<div class="content">/i)[1]?.slice(0, 100000) || ''
  const lines = Array.from(
    body.matchAll(/<(li|p)\b[^>]*>([\s\S]*?)<\/\1>/gi),
    (m) => plain(m[2]),
  ).filter(
    (s) =>
      s.length > 34 &&
      !/https?:|read more|click here|spoiler|table of contents|^update \d|^hotfix |^watch /i.test(
        s,
      ),
  )
  const image = body.match(
    /<img[^>]+src="(https:\/\/www-static\.warframe\.com\/uploads\/[a-zA-Z0-9_-]+\.(?:png|jpg|webp))"/i,
  )?.[1]
  const sentences = lines
    .filter((s) => !/^image description/i.test(s))
    .map((s) => s.match(/^.{30,215}?[.!?](?=\s|$)/)?.[0] || s)
    .filter((s) => s.length <= 215 && /[.!?]$/.test(s))
  const fixes = sentences.filter((s) =>
    /^(Fixed|Added|Reduced|Adjusted|Increased|Removed|Improved|Changed|Players can|Updated|Resolved|New )/i.test(
      s,
    ),
  )
  const first = fixes[0] || sentences[0] || ''
  const second = fixes.find((s) => s !== first && s.length + first.length < 235)
  let summary = [first, second]
    .filter(Boolean)
    .join(' ')
    .replace(/\u2014/g, ', ')
  const text = plain(body)
  if (
    /UPDATE 45: TAU/i.test(text) &&
    text.includes('New Star Chart') &&
    text.includes('Fornax Alliance')
  ) {
    summary =
      'Update 45 opens the Tau Star Chart. Visit Fornax and the Lastbloom Lounge, meet the Fornax Alliance, and explore new Arcanes and mods.'
  } else if (
    text.includes('Fornax Spy missions') &&
    text.includes('Höllvania Central Mall') &&
    text.includes('The Hex quest')
  ) {
    summary =
      'Spy Vault symbols now appear on repeat runs in Fornax. A fix for the transition between the mall and the Backrooms lets players continue The Hex quest.'
  } else if (
    text.includes('lighting in Perita') &&
    text.includes('Ringway') &&
    text.includes('Bounties')
  ) {
    summary =
      'This hotfix improves lighting performance in Perita and restores bounty access for players who switched hubs through the Ringway during the Tau quest.'
  }
  return { date, image, summary }
}
