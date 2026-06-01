import { BotId } from '~app/bots'
import { CHATBOTS } from '~app/consts'

export function useEnabledBots() {
  return Object.keys(CHATBOTS).map((botId) => {
    const bid = botId as BotId
    return { botId: bid, bot: CHATBOTS[bid] }
  })
}
