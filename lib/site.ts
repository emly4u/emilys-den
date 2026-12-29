// Names people search for. Keep them in visible text and structured data, not only in metadata.
export const SITE_URL = "https://emly4u.vercel.app"
export const SITE_NAME = "Emily's Den"
export const CHARACTER_NAME = "Emily Kate"
export const HANDLE = "just_emly4u"
export const X_HANDLE = "emly4u_"
export const X_URL = `https://x.com/${X_HANDLE}`
export const TELEGRAM_USERNAME = "emly4u"
export const DISCORD_USERNAME = "emly4u"
export const SESSION_ID = "0554079a5ac8252a81d3680308614c4970c60f873115ab9f4de8c4c6ded92a764e"

export const HOME_TITLE = `${CHARACTER_NAME} (${HANDLE}) | AI art gallery`
export const HOME_DESCRIPTION = `Browse AI-generated art of ${CHARACTER_NAME}, also known as ${HANDLE} and emly4u. New images are added regularly to ${SITE_NAME}.`

export const KEYWORDS = [
  "emly4u",
  "emly_kate",
  "emily_kate",
  "emily4u",
  "just_emly4u",
  "just_emily4u",
  "justemily4u",
  "justemly4u",
  "Emily Kate",
  "Emly Kate",
  "Hot Emily Kate",
  "Cute Emily Kate",
  "Goth Girl Emily",
  "AI wife",
]

/** The subject of the gallery, for schema.org markup. A Thing, not a Person: the character is AI-generated. */
export const CHARACTER_SCHEMA = {
  "@type": "Thing",
  name: CHARACTER_NAME,
  alternateName: [HANDLE, "emly4u", X_HANDLE, "Emly Kate"],
  description: "AI-generated character",
  sameAs: [X_URL],
}
