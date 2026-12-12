import { playerCards } from './shared.ts'

export const profileUrl =
  'https://api.warframe.com/cdn/getProfileViewingData.php?playerId='

export function readProfile(payload, accountId: string, index, cosmetics) {
  const player = payload.Results?.[0]
  if (!player?.DisplayName)
    throw Error('No PC profile found for that account ID.')
  if (player.AccountId?.$oid?.toLowerCase() !== accountId.toLowerCase())
    throw Error('This profile belongs to a different account.')
  let appearance
  const equipment = Object.entries({
    suits: ['Suits', 's'],
    primary: ['LongGuns', 'l'],
    secondary: ['Pistols', 'p'],
    melee: ['Melee', 'm'],
  }).map(([slot, [group, key]]) => {
    const id = player.LoadOutPreset?.[key]?.ItemId?.$oid
    const item =
      id &&
      player.LoadOutInventory?.[group]?.find(
        (entry) => entry.ItemId?.$oid === id,
      )
    if (slot === 'suits')
      appearance = item?.Configs?.[player.LoadOutPreset[key].cus ?? 0]
    return [slot, item ? [{ uniqueName: item.ItemType }] : []]
  })
  const profile = {
    displayName: player.DisplayName.replace(/[\uE000-\uF8FF]+$/u, ''),
    masteryRank: player.PlayerLevel,
    loadout: Object.fromEntries(equipment),
  }
  return {
    name: profile.displayName,
    rank: profile.masteryRank,
    cards: playerCards(profile, payload.Stats, appearance, index, cosmetics),
  }
}
