# Agentic Executions

An [agentic execution](/docs/concepts#agentic-execution), or run, is work that an agent does in the background. Most runs are started by other systems through the API. The **Agentic executions** page lists the runs of a workspace (a data set), shows what each one did, and lets you start one yourself. For how runs are defined in code, see the [reference](/docs/agents/agentic-execution); for starting them from another system, see the [API guide](/docs/connect/agentic-execution-via-api).

You see the runs you started. With the permission to view all agentic executions, you see everyone's, see [Roles and Groups](/docs/management/roles-and-groups#permissions).

## The List of Runs

**Agentic executions** in the left sidebar opens the list, newest runs first. Each row shows:

- the type of run and its number, the agent, and who started it,
- the status and, for a run that failed, the reason,
- when it started and how long it took. A run that has not started yet shows how long ago it was queued.

| Status | Meaning |
|---|---|
| **Waiting to start** | The run is in the queue. |
| **Running** | The agent is working on it. |
| **Finished** | The agent returned a result. |
| **Failed** | Something went wrong, or the agent could not give a valid result. |
| **Stopped by the agent** | The agent ended the run for a reason that its plugin defines, for example because the record it needs does not exist. |

The tabs narrow the list to runs that are waiting or running (**Running**), or to runs that ended without a result (**Failed**, which includes the ones stopped by the agent). You can also filter by agent and, if you see everyone's runs, by who started them. The filters are part of the page's address, so you can bookmark or share a filtered list.

## Starting a Run

1. Click **New run**.
2. Pick what to run. The types of run are grouped by the agent that offers them. When there is only one, this step is skipped.
3. Fill in the form. Its fields come from the input that the type of run asks for. If the agent accepts file uploads, you can add files too.
4. Click **Start run**. The page of the new run opens.

An empty field can mean different things to an agent. Where it matters, the form says under the field what the run gets: the default, no value (null), empty text or an empty list. Links next to it let you pick another one.

A mistake in the input is shown under its field, and the run does not start until it is corrected.

## The Page of a Run

The top of the page shows who started the run and whether they used the panel or the API, its status, agent and number, when it started and how long it took. While a run is waiting or running, the page updates every few seconds until the run ends. If you see everyone's runs, a waiting run also shows how many other runs in the workspace are waiting or running.

- **Input:** every value the run was started with, and the names of any uploaded files.
- **Steps:** the tools the agent used, in order, with what it wrote before using them. Steps are saved each time the agent finishes an answer, so a run that is still working may not show its latest ones.
- **Result:** what the agent returned. Unfold the parts you need, or switch to **Raw** for the JSON.
- **Why it failed:** a run that failed or was stopped shows the reason at the top. Its failure code is the last line under **Steps**; the codes are listed in the [API guide](/docs/connect/agentic-execution-via-api#failure-codes).
- **API request:** the request that starts a run with the same input. Replace `<API_TOKEN>` with the [API key](/docs/connect/manage-api-keys) of a service account.

**Run again** opens the form filled in with the same input, so you can change it before you start. The result is a new run with its own number. Uploaded files are not carried over.

## The Conversation Behind a Run

An agent works through a run in a conversation of its own. **Open as conversation** shows it, once the agent has answered, to the person who started the run and to people who may view all agentic executions or all conversations.

The conversation is read-only, and it is not listed under **Conversations**. **View run** leads back to the run.
