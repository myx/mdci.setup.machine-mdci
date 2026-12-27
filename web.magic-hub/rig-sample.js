// The rig made up: it takes the wire commands of the service, and changes the model itself.
import { SAMPLE_ROWS, SAMPLE_PARTS } from "./sample.js";

/** `isVisitor`: a guest of a real rig looks round, so nobody is the owner and the setup of that rig stays. */
export function createSampleRig(hubModel, isVisitor = false) {
	const patchSession = (sessionId, changeRow) => hubModel.put("sessions", { id: sessionId, ...changeRow(hubModel.get("sessions", sessionId)) });
	const SESSION_ACTIONS = {
		message: ({ device: sessionId, text: saidText }) => patchSession(sessionId, (sessionRow) => ({ said: [...sessionRow.said, ["Rig owner", saidText]] })),
		pause: ({ device: sessionId }) => patchSession(sessionId, () => ({ state: "paused" })),
		resume: ({ device: sessionId }) => patchSession(sessionId, () => ({ state: "running" })),
		stop: ({ device: sessionId }) => patchSession(sessionId, () => ({ state: "closed" })),
		launch: ({ member: memberName, goal: goalText }) => {
			const sessionId = `s${Date.now()}`;
			hubModel.put("sessions", { id: sessionId, name: goalText, member: memberName, note: "just started", state: "running", groups: ["g3"], steps: [["now", "Read the goal"]], said: [["Rig owner", goalText]] });
			return { device: sessionId };
		}
	};
	const WIRE_COMMANDS = {
		"execute-action": (actionValues) => SESSION_ACTIONS[actionValues.action](actionValues),
		"create-group": ({ name: groupName }) => {
			if (hubModel.all("groups").some((groupRow) => groupRow.name === groupName)) { throw Object.assign(new Error("refused"), { fields: { name: "There is a workspace of this name already." } }); }
			hubModel.put("groups", { id: `g${Date.now()}`, name: groupName, mine: true });
		},
		"leave-group": ({ group: groupId }) => hubModel.drop("groups", groupId),
		"link-device": ({ device: sessionId, group: groupId }) => patchSession(sessionId, (sessionRow) => ({ groups: [...new Set([...sessionRow.groups, groupId])] })),
		"unlink-device": ({ device: sessionId }) => hubModel.drop("sessions", sessionId),
		"task-stop": ({ task: taskId }) => { hubModel.put("tasks", { id: taskId, state: "stopped" }); },
		"account-keys": () => ({ keys: [
			{ id: "owner-laptop", name: "Laptop", state: "active", fingerprint: "SHA256:7dGq0fV3mXyT1uKc", isUsed: true }, { id: "owner-old-phone", name: "Old phone", state: "revoked", fingerprint: "SHA256:Qb9rL2sWnE8aZp4H", isUsed: false }] }),
		"group-invite-member": () => {},
		"dispatch-ask": () => {},
		"try-link": () => {}
	};
	return {
		isLive: false,
		open({ onConnect, onSession }) { onConnect(); hubModel.load(SAMPLE_ROWS); onSession(isVisitor ? { type: "tier-contact", name: "Guest", email: "guest@example.org" } : { type: "tier-owner", name: "Rig owner", email: "owner@example.org" }); },
		roles: () => isVisitor ? [{ id: "", tier: "tier-contact" }] : [{ id: "", tier: "tier-owner" }, { id: "g1", name: "Operator", tier: "tier-client", group: "g1" }, { id: "g2", name: "Reviewer", tier: "tier-contact", group: "g2" }],
		/** The setup outlives a page here, as it does on a rig. */
		readSetup: async () => isVisitor ? null : JSON.parse(localStorage.getItem("sample.setup") ?? "{}"),
		async saveSetup(newSetup) { localStorage.setItem("sample.setup", JSON.stringify(newSetup)); },
		async search() { return null; },
		async questionWords() { return []; },
		async searchTalk() { return null; },
		async searchOutside() { return []; },
		async board() {
			const stateCounts = {};
			for (const { state: itemState } of hubModel.all("board")) { stateCounts[itemState] = (stateCounts[itemState] ?? 0) + 1; }
			return { counts: stateCounts, more: false, rows: hubModel.all("board").map((boardItem) => ({ ...boardItem, canOpen: true })) };
		},
		openItem: async (itemId) => ({ text: `# ${hubModel.get("board", itemId).title}\n\nWhat is to be done, and when it is done:\n\n- [x] the list of hosts\n- [ ] one run on \`web-1\`\n\n> A run that fails changes nothing.\n`, more: false }),
		parts: async () => SAMPLE_PARTS,
		async callPart(partId, callName, callValues) {
			const samplePart = SAMPLE_PARTS.find(({ id: knownId }) => knownId === partId);
			return { [{ [samplePart.inbox]: "entries", [samplePart.directory]: "nodes" }[callName] ?? "blocks"]: samplePart.answers[callName](callValues) };
		},
		async readTasks() {},
		hasOlderTasks: false,
		async openTask() {},
		closeTask() {},
		async openSession() {},
		closeSession() {},
		retry() {},
		async signIn() {},
		async signOut() {},
		async send(commandName, commandValues) { return WIRE_COMMANDS[commandName](commandValues) ?? {}; }
	};
}
