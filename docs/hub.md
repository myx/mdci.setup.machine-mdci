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
| Dashboard | What needs you first, from admin up the projects whose last deploy failed and the figures of the rig, and the figures of your tools | contact |
| Workspaces | Each workspace, with its work and its people, and what each person is there | contact |
| Sessions | The sessions of the team: who takes part, what is said, what is on the list of each | contact |
| People | The people and team members you share a workspace with, and what each may do | contact |
| Inbox | Questions put to you, requests that wait for your yes, and what you asked | contact |
| What is stuck | What does not move, since when, and what waits for it | contact |
| Runs | What ran, how it ended, and what failed | contact |
| Dispatch | The planned work, by its state | contact |
| Actions | The tools of your projects and the operations you may run | contact |
| Tasks and lines | What runs and what waits in line, with its output | admin |
| Plans | The current goals, the epics and plans by their state with how much of each is done, the backlogs, the sketches and the proposals of the team | admin |
| Routines | The routines of the team, by whether each can be started | admin |
| Work time | When the team works, what holds now, and who is on vacation or overtime. An admin sets a planned maintenance, and the owner changes the hours and the weekend | contact |
| Manuals | The manuals of the projects, for their users and for their maintainers | admin |
| Places | The workspaces and folders the rig knows by name, and what stands in each | admin |
| Deploys | The projects that go to a host, what a deploy of each stands on, its last deploys, and its start. A button at the top takes in or builds the source | admin |
| Hosts | Each host that a project deploys to, with its last check from here, its last answer and what stands on it | admin |
| Routing | Each router that takes a structure file from here, when it was last applied, and how many changes wait for it. The owner applies it | admin |
| Subsystems | The parts of the tooling, which are installed on the rig, and the manual of each. The owner installs, updates and uninstalls them | admin |

Plans, Routines, Work time, Manuals, Places, Deploys, Hosts, Routing and Subsystems stand under More lists in the menu. Two more views stand there: a map of how people, workspaces and sessions belong together, and all operations as a tree.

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

- **Find something.** Type into the search field. It looks in the open lists, in the documents you may read, and from admin up in Jira, in Confluence, in the plans and manuals by their titles, in the places, in the names of the projects that are deployed and in the help of the tooling. An owner also searches what was said in sessions. A plain question works too.
- **Watch the rig.** An admin sees figures on the Dashboard: sessions, open questions, the team, the main loop, the services, the machine, the disks and the checks that wait. An owner also sees the tokens and the data of the team. A load, the memory and a disk are drawn as bars against their limit, with marks where each level begins. The percent of a load is what it asks of the processors: above 100, work waits for them. The figures are read again every half a minute while the Dashboard is on screen. The words `Worth a look` and `Needs action` mark a figure past its limit. A press on the title of some panels opens the list behind it.
- **See what is not well.** The figures that the rig judges as bad or worth a look stand on the Dashboard under Not well, the worst first. The menu shows their number beside Dashboard, on every list. A press on one leads to its panel. With nothing wrong, the head of the figures says `All is well` and when that was read.
- **Start a service that stopped.** The panel Services says whether the schedule and the reading of messages run. Where one is stopped, an admin presses `Start a stopped service` there and chooses it. One that is switched off, or that cannot start on this host, says why.
- **See which sessions take the most tokens.** An owner sees the five greatest on the Dashboard, each with a bar. The other sessions stand below as one sum, with their number. Counted are the sessions that are not over, and those that ended today. A name that ends in `+` used more than its figure says.
- **See the tokens over time.** An owner sees a chart of the last thirty days on the Dashboard. A bar is a day, and its parts are the members with the most tokens. The other members are one grey part. All kinds of tokens count, those read from the cache too. The bar of today is pale, because the day is not over.
- **Look at a chart in its own view.** Press the chart on the Dashboard. There you choose tokens or runs, the time, and days, weeks or months. You can keep some members, routines or presets, and join the figures by any of them. Bars, areas, lines and a pie show the same figures, and a table stands below. The address of the page holds what you chose, so a link or a bookmark opens the same chart. Whoever opens it needs the right to that chart.
- **Arrange the figures.** Press `Arrange` in the head of the figures. Each panel can then be moved or hidden. The browser keeps the order. Where something that is not well belongs to a hidden panel, a press on it asks first and then shows the panel again.
- **Look up a command.** An admin types a word of its name or of its help, and opens the find. The help shows how the command is called and what it does. Nothing is run.
- **See how a plan goes.** An admin opens Plans and picks one. What is still open stands first, then the text. Its headings stand as a list, and each leads to its part. The current goals stand above the plans, the backlogs, sketches and proposals below them. What is closed stands in the archive at the end. A document is only read here.
- **Ask the team.** Open Inbox and ask. The answer comes back into the Inbox.
- **Answer a question.** Open it in the Inbox, choose an answer or write one.
- **Close a question that is out of date.** Open it in the Inbox and choose `Dismiss without an answer`. Nothing is answered or decided. Whoever asked sees who closed it, with your reason if you give one.
- **Pass a question on.** Open it in the Inbox and choose `Pass on to another person`. Pick the person, and give a reason if you want to. The question stays open and moves to that person’s Inbox. You can no longer answer it. A permission cannot be passed on.
- **Speak to a session.** Open it and write below its talk. This starts at client. Pausing, resuming, stopping and starting again start at admin. A stop first shows the runs it reaches.
- **Start a session.** An admin opens the menu `Index` and chooses `Start a session`. The box asks first how it runs, and then only for what that way needs. A member on vacation is marked in the list, and can still be picked. A name is optional. Put no secret into the text.
- **Install or update a part of the tooling.** The owner opens Subsystems and picks one. Its menu offers what can be done with it, and says why where something cannot. `Update all` stands at the top of the list. Each runs as a task that follows the deploys one after another, and goes on when the Hub is closed. The page of the task shows what it says. The pages of the Hub themselves change only with a deploy of the rig.
- **See what a team member does.** An admin picks it in People and opens it. Its page says what it is for, which sessions it works in, which files it reads, and what it may touch. Press a file to read it. Close leads back to its page. `Start a session with this member` in its menu opens the form of a start with that member already chosen. No setting of a member is shown.
- **See when the team works, and who is away.** Open Work time. It shows what holds now, the next change, and the hours of each day on the clock of the team. Below stand the members on vacation or on overtime, each with its end. An admin sees everyone who is away and who set each flag, and you see those your role shows.
- **Change the work time.** The owner presses `Change work time` there. The form opens with the hours, the work days and the weekend as they are. It holds for the whole team, on the clock of the team. Where the work days are all days but the weekend, they follow a later change of the weekend.
- **Set a planned maintenance.** Press `Set maintenance` there and choose its end. Until then the monitoring lists each alarm as muted. The event track says who set it.
- **Set a vacation or overtime.** Press `Vacation or overtime` there, or in the menu of a member in People. Choose the member and, if you know it, the end. With no end it holds until somebody ends it. `Set overtime` is for the whole team, and ends at the latest when the next work time starts.
- **Start a routine.** A routine is a written way of work that the team follows. An admin opens Routines and picks one. Its page says who runs it and who takes part, above its text. `Start this routine` asks for one member at each place that is picked at the start. The rig fills the other places. Say what to work on where the routine needs it. A routine that cannot be started says why.
  - `Members working together`: pick one member or more, and say what for.
  - `One member, alone`: the same, for one member.
  - `The duty of a member`: the member takes up its own duty. Say what to look at only where it is not everything. A member has one duty at a time.
  - `A prompt with no routine`: the text goes to one member as it is. With nobody chosen it goes to a plain agent, which has no session. Its work then stands in no list.
- **Watch the runs of a session again.** Where nothing watches the runs of a session, its page says so. The end of a run may then go unseen. An admin chooses `Watch its runs again` in its menu.
- **Unblock a session.** An admin brings the coordinator into it from its menu. The coordinator assesses it, unblocks it with the people in its thread, and reports.
- **End a session at once.** Only the owner of the rig can do this, for a session that no stop reaches. Its agents are cut off, and none hands back its work. The box first names those agents, the questions that are dismissed, and what stays. It asks for a typed word.
- **Find a session.** A session opens from every list that names it, a closed one too.
- **See what came of your question.** `What I asked` holds what you asked for and its state: waiting to be taken up, taken up, or answered. `Mark as read` puts an answer aside. A new answer is told on whatever screen you have, and one press opens it.
- **See what the admins decided.** A feature you asked for stands in `What I asked` too: an admin decides, it was given to you, or it was dismissed. An admin also finds there each change of a person that others must agree to, and takes it back.
- **Start failed work again.** Open the run under Runs and press `Start again`. This starts at admin.
- **Ask for planned work.** Open Dispatch and ask for it, for another order, or for its end. This starts at admin.
- **Take in or build the source.** An admin presses `Build or ingest` at the top of Deploys and chooses one of three ways. The first takes in what changed in the source. The second makes the index of the source anew. The third builds everything, and writes the folders `distro` and `export` of the workspace anew. It runs as a task in the line `build`, and its output opens. A build goes on after a step that failed, so the task then ends as failed, and its last lines name each project and file that is still wrong. A build does not start while a deploy runs or waits, and a deploy does not start while a build does. What somebody runs by hand is not noticed.
- **Find what a silent host holds up.** A host that gave no answer to its last check stands on the Dashboard under Hosts with no answer. Its page says when it was asked and when it last answered, and names each project that stands on it. `Check now` asks it again. An answer takes it off the Dashboard. A press on a project opens it, to deploy it again.
- **Ask all hosts.** An admin opens Hosts from the menu, under More lists, and presses `Check now`. No host is asked by itself.
- **Ask the hosts of a project.** An admin opens the project under Deploys and presses `Check now`. The Hub asks each of its hosts by ssh. The host then says whether it answered, and when. A host that gave no answer is unknown, and is never shown as well. The last answer of each stays.
- **Repair a deploy that failed.** The project stands on the Dashboard under Failed deploys. Its page then begins with the host that did not take the deploy, the install step it stopped at and the reason. `Open the output` shows what the deploy wrote. Repair the file, take in the source, and press `Deploy again`: it starts the same way once more, after you type the name of the project. The page of that output leads back to the project by the menu entry `The deployed project`.
- **Bring the source of a project up to date.** An admin opens the project under Deploys and presses `Sync the source`. The box names each file that is not committed. Typing the name of the project starts the pull from its repository. Work that is not in the way stays as it is. Where it is in the way, uncommitted files go into a git stash, and commits that were not pushed go to a branch `GitClonePull-backup/…`. Where other files are uncommitted by then, nothing is pulled, and the page has to be read again. A project that is no git checkout of its own offers no sync. One on a branch other than `main` or `master` refuses it. Take in the source afterwards, before a deploy.
- **Deploy a project.** An admin opens it under Deploys, reads what goes to which host, and chooses files, install steps or both. The page names what changed since the last deploy from here, and each file that was not taken in yet, with a button to take it in. It also names each file that is not committed in git yet. Such a file does not stop the start. Typing the name of the project starts it. The deploy then runs as a task in the line `deploy`, one after another, and its output opens. At its end it asks each host by ssh whether it still answers, and the last lines of the output say so. A host that gives no answer then stands on the Dashboard under Hosts with no answer. Where a host, a folder, a step or a setting was added or removed since the page was read, nothing starts, and the page has to be read again. A file that changes after the page was read does not stop the start. What is sent is the source as it was last ingested. The host must accept the key of the account the Hub runs under. Where no key is found for a host, the page names the folder it is looked for in, and offers no start. Whether the host accepts a key shows only in the deploy itself. The page then lists the last deploys, each with its time, its way, the person and how it ended, and opens the output of those the rig still lists. Where the tooling that deploys is not installed, the list says so. A deploy that somebody ran by hand is not among them.
- **Change a setting of a project.** The owner opens the project under Deploys and presses `Change a setting` in the card Settings. The box offers each setting that holds one value. Type the new value whole, because the old one is not shown. It takes no blank, quote, dollar sign or backslash. The value goes into the `project.inf` of that project alone, also where a project it requires sets it. The page then lists that file as not taken in yet: press `Build or ingest`, then deploy. A list of values, and a value kept in a file such as a password, are changed in the source itself. Where the file changed since the page was read, nothing is written. The record says who changed which setting, never the value.
- **Apply the routing to a router.** Open Routing and then the router. Its page names what an apply adds, changes and removes since the last apply from here. It also names what the file holds, never a value. The owner presses `Apply the routing` and types the name of the router. An apply sends the whole structure file, so what the file does not hold goes off the router. The box names each entry that goes. Where the file changed since the page was read, nothing starts. The apply runs as a task in the line `deploy`, and its output opens. A router that nothing was applied to from here has nothing to compare with.
- **See what a person has.** Open the person, then their access. Each entry says the way it came. An admin gives and takes there, and sees what a change opens or hides before it is made.
- **See what a person may touch on the rig.** The owner opens the person, then `Standing permissions`. Each names a tool and a place, who gave it and until when it holds. `Take away` ends it, and the next call that needs it is refused.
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

Choose Install in the menu [Interface](#interface). Where a browser cannot do it by itself, the box says which of its own menu entries does. Without a connection the installed Hub opens with the lists it had last, and says how old they are. A sign-out removes them from the device. While a rig is updated, the page may say that it and the rig are of different versions. It then goes on by itself.

## Interface

The menu Interface is the last one in the menu. Its title is the same signs in every language, `ABC ᭆ ✍︎` after the picture 文A, so you find it in a language you do not read. It holds what belongs to your browser, and is there before you sign in too:

- The language of the Hub.
- Its look and feel: `baseline`, `soft`, `simple`, `desktop` or `boring`. A small picture beside each name shows it. An organisation may leave some out.
- The side the menu stands on.
- The size of the text, from 80 to 150 percent.
- Install, the tools for finding a fault, and a reset that forgets what the browser kept.

## Your account

The menu of your account shows your address, your tier and your name. Press your name to change it. An admin changes the other two. The menu also holds your keys for signing in and what you may do here. You sign out there, and you can give up your access there.

## Planned

Not there yet:

- a search inside the manuals, and links from one manual to another.
- running a command of a place.
- deploys: the sync of all sources at once.
- settings of the rig, and spending.
- notifications on the device while the Hub is closed.
- a health page of the services.
- making a workspace, inviting people into it and leaving it.
- charts of other figures over time, a comparison with the time before, and a chart of your own choice on the Dashboard.
- a page for a browser that is too old for the Hub.

The Manager Console of the workspace has the commands of a place and the settings today.
