# Managing Agents

An [agent](/docs/concepts#agent) belongs to one workspace (a data set). The **Agents** page in the left sidebar lists the agents of the workspace and says when each one was last used, in a conversation or in an [agentic execution](/docs/concepts#agentic-execution). Click an agent to open its page.

While a workspace is new, a **Get started** card above the list shows people who can add or change agents what is left to do: connect integrations, try an agent in Chat and give people access. It goes away when everything is done, or when you hide it.

## Adding an Agent

1. Click **Add agent**.
2. Choose a type. The types come from the plugins installed on the instance, see [Agent classes](/docs/agents/agent-classes).
3. Give the agent a name, and fill in the settings that the type can't do without.
4. Click **Add agent**. The page of the new agent opens, with everything else on its **Settings** tab.

## The Page of an Agent

The header shows the agent's type and its ID, which the API asks for. **Open Chat** starts a conversation with the agent.

**Overview** shows, depending on your permissions:

- the latest agentic executions and conversations. Without the permission to view everyone's, you see your own,
- a warning when the last three or more executions in a row broke with an error,
- **Start from the API**: what the agent can be asked to run, the input each of these takes, and an example request to copy. The [API guide](/docs/connect/agentic-execution-via-api) describes the rest.

**Settings** holds the name and description, the integrations whose tools the agent may call (**Tool sources**), and the settings that the agent's type defines. People who can't change the agent can read them there.

## When an Agent Stops Working

After an update of its plugin, the saved settings of an agent may no longer be valid. The list then puts the agent first, with **Settings no longer valid**. **Fix** opens the settings, where the fields to correct are marked. The agent works again once they are saved.

**Not working** means that the plugin of the agent's type isn't installed on the instance. The agent's settings are kept, and it works again when the plugin is back.

Both are shown to admins only. Other people don't see such an agent in the list.

## Deleting an Agent

Choose **Delete agent…** in the menu of the agent. It stops working and can't be brought back, and systems that start it through the API get an error. Its conversations and executions stay.
