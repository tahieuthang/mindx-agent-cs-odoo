import type { TicketStateType } from "../state.js";

export async function notifySlackNode(state: TicketStateType): Promise<Partial<TicketStateType>> {
  console.log(`\n [Notify Slack ${state.ticketId}] Sending approval request to Slack...`);

  const token = process.env.SLACK_BOT_TOKEN;
  const channel = process.env.SLACK_CHANNEL_ID;
  if (!token || !channel) {
    console.warn(`   >>> SLACK_BOT_TOKEN or SLACK_CHANNEL_ID is missing in .env. Skipping Slack notification.`);
    return {};
  }

  const payload = {
    channel: channel,
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Yêu cầu phê duyệt mới: Ticket #${state.ticketId}*\n*Tóm tắt Agent:* ${state.agentSummary || "Không có tóm tắt"}\n*Template:* \`${state.templateName}\``
        }
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: {
              type: "plain_text",
              text: "Approve",
              emoji: true
            },
            style: "primary",
            value: `approve_${state.ticketId}`,
            action_id: "approve_button"
          },
          {
            type: "button",
            text: {
              type: "plain_text",
              text: "Reject",
              emoji: true
            },
            style: "danger",
            value: `reject_${state.ticketId}`,
            action_id: "reject_button"
          }
        ]
      }
    ]
  };

  try {
    const response = await fetch("https://slack.com/api/chat.postMessage", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },
      body: JSON.stringify(payload)
    });

    const responseData = await response.json();
    if (!response.ok || !responseData.ok) {
      console.error(`   >>> Failed to send Slack notification:`, responseData.error || response.statusText);
    } else {
      console.log(`   >>> Slack notification sent successfully!`);
    }
  } catch (error) {
    console.error(`   >>> Error sending Slack notification:`, error);
  }

  return {};
}
