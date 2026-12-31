# The Hub

[Back to the README](../README.md)

For the people who work in the Hub. To set one up for a host, read [Set up the Hub](hub-setup.md).

The Hub is the web page of a team rig, at the host name of the rig. There a person sees the work they take part in, answers what waits for them, and starts what they may start. It works in a browser and installs as an app. It speaks English, German, Italian and Russian.

It is meant as the place where each person does their part of the work, whatever their role. The Manager Console of the workspace is meant to show the same in a terminal.

## What you see is what you may do

The rig decides what each person sees. Nothing beyond your access is sent to your browser.

- Your **tier** says how much of the rig is open to you: contact, client, admin or owner.
- A **role** is what you act as: a tier on the whole team or on a product, or a working role you were given. Change it by the first entry of the menu.
- You see what belongs to the role you chose, and nothing of your other roles. The menus, the lists, the panels and the commands change with it.
- A **feature** opens or hides one part of the Hub for a person or a role. Where a feature is shown and not open, you can ask for it there.

That entry says `Acting as` and the role. The list behind it holds your role on the team, your roles on products and your working roles. A role you hold for several products stands there once as `All`, and once for each product. Each window keeps a role of its own, and a new window begins with the last one chosen.

An address the rig does not know gets no access. The sign-in page then offers to ask for it. After a dismissed request the same address or person cannot ask for the same again for 30 days.

## The lists

| List | What it holds | Lowest tier |
|---|---|---|
| Dashboard | What needs you first, the figures of the rig from admin up, and the figures of your tools | contact |
| Workspaces | Each workspace, with who and what belongs to it, and how its work stands | contact |
| Sessions | The sessions of the team: who takes part, what is said, what is on the list of each | contact |
| People | The people you share a workspace with, and what each may do | contact |
| Inbox | Questions put to you, requests that wait for your yes, and what you asked | contact |
| What is stuck | What does not move, since when, and what waits for it | contact |
| Runs | What ran, how it ended, and what failed | contact |
| Dispatch | The planned work, by its state | contact |
| Actions | The tools of your projects and the operations you may run | contact |
| Tasks and lines | What runs and what waits in line, with its output | admin |
| Manuals | The manuals of the projects, for their users and for their maintainers | admin |
| Places | The workspaces and folders the rig knows by name, and what stands in each | admin |
| Deploys | The projects that go to a host, what a deploy of each stands on, its last deploys, and its start. A button at the top takes in or builds the source | admin |

Manuals, Places and Deploys stand under More lists in the menu. Two more views stand there: a map of how people, workspaces and sessions belong together, and all operations as a tree.

Below admin, a list holds only what belongs to your own workspaces.

A search takes no notice of accents or of capital letters. `Clear the search` and `Show all` bring the whole list back.

## Tools of projects

A project can bring a tool of its own, with its forms and its answers. It needs no change of the Hub.

- The tools stand in Actions, under `Tools of projects`.
- What waits in them stands in the Inbox, and their figures stand on the Dashboard.
- What they know about people and workspaces stands in the map, under `From the tools of projects`.

A tool of a project from outside waits for the owner. The owner sees what it declares under `This rig` > `Foreign projects`, and approves it or takes the approval back. A project whose files changed since then is closed until the next approval.

How to make one: `docs/project-tools.md` of the package `myx.distro-.local`.

## Common tasks

- **Find something.** Type into the search field. It looks in the open lists, in the documents you may read, and from admin up in Jira, in Confluence, in the manuals by their titles, in the places, in the names of the projects that are deployed and in the help of the tooling. An owner also searches what was said in sessions. A plain question works too.
- **Watch the rig.** An admin sees figures on the Dashboard: sessions, open questions, the team, the main loop, the machine, the disks and the checks that wait. An owner also sees the tokens and the data of the team. A load, the memory and a disk are drawn as bars against their limit, with marks where each level begins. The percent of a load is what it asks of the processors: above 100, work waits for them. The figures are read again every half a minute while the Dashboard is on screen. The words `Worth a look` and `Needs action` mark a figure past its limit. A press on the title of some panels opens the list behind it.
- **See the tokens over time.** An owner sees a chart of the last thirty days on the Dashboard. A bar is a day, and its parts are the members with the most tokens. The other members are one grey part. All kinds of tokens count, those read from the cache too. The bar of today is pale, because the day is not over.
- **Arrange the figures.** Press `Arrange` in the head of the figures. Each panel can then be moved or hidden. The browser keeps the order.
- **Look up a command.** An admin types a word of its name or of its help, and opens the find. The help shows how the command is called and what it does. Nothing is run.
- **Ask the team.** Open Inbox and ask. The answer comes back into the Inbox.
- **Answer a question.** Open it in the Inbox, choose an answer or write one.
- **Speak to a session.** Open it and write below its talk. This starts at client. Pausing, resuming, stopping and starting again start at admin. A stop first shows the runs it reaches. A session opens from every list that names it, a closed one too.
- **See what came of your question.** `What I asked` holds what you asked for and its state: waiting to be taken up, taken up, or answered. `Mark as read` puts an answer aside.
- **Start failed work again.** Open the run under Runs and press `Start again`. This starts at admin.
- **Ask for planned work.** Open Dispatch and ask for it, for another order, or for its end. This starts at admin.
- **Take in or build the source.** An admin presses `Build or ingest` at the top of Deploys and chooses one of three ways. The first takes in what changed in the source. The second makes the index of the source anew. The third builds everything, and writes the folders `distro` and `export` of the workspace anew. It runs as a task in the line `build`, and its output opens. A build goes on after a step that failed, so the task then ends as failed, and its last lines name each project and file that is still wrong. A build does not start while a deploy runs or waits, and a deploy does not start while a build does. What somebody runs by hand is not noticed.
- **Ask the hosts of a project.** An admin opens the project under Deploys and presses `Check now`. The Hub asks each of its hosts by ssh. The host then says whether it answered, and when. A host that gave no answer is unknown, and is never shown as well. The answers stay until the page is left.
- **Deploy a project.** An admin opens it under Deploys, reads what goes to which host, and chooses files, install steps or both. The page names what changed since the last deploy from here, and each file that was not taken in yet, with a button to take it in. Typing the name of the project starts it. The deploy then runs as a task in the line `deploy`, one after another, and its output opens. Where a host, a folder, a step or a setting was added or removed since the page was read, nothing starts, and the page has to be read again. A file that changes after the page was read does not stop the start. What is sent is the source as it was last ingested. The host must accept the key of the account the Hub runs under. Where no key is found for a host, the page names the folder it is looked for in, and offers no start. Whether the host accepts a key shows only in the deploy itself. The page then lists the last deploys, each with its time, its way, the person and how it ended, and opens the output of those the rig still lists. Where the tooling that deploys is not installed, the list says so. A deploy that somebody ran by hand is not among them.
- **See what a person has.** Open the person, then their access. Each entry says the way it came. An admin gives and takes there, and sees what a change opens or hides before it is made.
- **See what a role brings.** An admin opens the role. `What it opens` lists its features, and `Who has it` its people. A feature can be given to the role or hidden in it, and that counts at once for everyone who has the role.
- **Add or change a person.** An admin adds a person, changes their details, suspends them, lets them in again or removes their access. A suspended person is signed out at once.
- **Look at the Hub as someone else.** An admin opens the card of a person or a role and looks from there. Such a window only reads.
- **Set the Hub for everyone.** The owner opens `This rig` > `The Hub for everyone`. The colours, the logo, the line at the foot, the policy link and the first look are set there.

Making, changing or removing an admin is decided together. It is done once more than half of the admins and owners agree, or as soon as one owner does. The request stands in their Inbox. An admin at the agents console of the host finds it too, under Pending Questions > Requests.

## What you type is kept

- Before a change of role or a new version of the Hub, a box asks where text is not sent yet.
- A line you began in a session is there again when you come back to that session.
- `Back` returns to the place you came from, and closes a box that is open.
- An entry that cannot be used now stays in its place and says why.

## Pages of other systems

The Hub never leaves its own page.

- A task of Jira and a page of Confluence open inside the Hub, for whoever may search them.
- A page of a site that the host allows opens in a window of the Hub, which can be put aside and brought back.
- The last five windows used stay as they were left. An older one loads its page anew when it is opened, so finish what is typed there first.
- Any other address opens in a new tab.
- Where the browser refuses a new tab, a box shows the address to press or to copy.

## Install it as an app

Choose Install in the menu of your account. Where a browser cannot do it by itself, the box says which of its own menu entries does. Without a connection the installed Hub opens with the lists it had last, and says how old they are. A sign-out removes them from the device.

## Your account

The menu of your account holds your name and language, your keys for signing in, and the look of the Hub. The looks are `baseline`, `soft`, `simple`, `desktop` and `boring`, and an organisation may leave some out. You can also give up your access there.

## Planned

Not there yet:

- a search inside the manuals, and links from one manual to another.
- running a command of a place, and installing or updating subsystems.
- deploys: the sync of the sources, and the routing.
- settings of the rig, the schedule, spending, and planning documents.
- notifications on the device while the Hub is closed.
- a health page of the services.
- making a workspace, inviting people into it and leaving it.
- a page of each member of the team, and joining a session that runs.
- charts of other figures over time, gauges for load, memory and disks, and a page of its own for each chart.
- a page for a browser that is too old for the Hub.

The Manager Console of the workspace has the commands of a place, the subsystems, the settings and the schedule today.
