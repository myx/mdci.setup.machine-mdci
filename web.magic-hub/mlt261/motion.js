// The motion that a style gives a node by a class. Nothing here says how long it takes, or that there is any.

/** The animations that a move waits for, so that the same move, started again while it runs, waits for them too. */
const moveAnimations = new WeakSet();

/** Puts `moveName` on a node in the page, and takes it off once the motion that this gives is over. Then calls `afterMove`. With no motion, as where the system asks for less, or with the page out of sight, it is done at once. */
export function moveNode(movingNode, moveName, afterMove = () => {}) {
	// what the node or a part of it already does is its own, and may take long
	const ownAnimations = new Set(movingNode.getAnimations({ subtree: true }).filter((nodeAnimation) => !moveAnimations.has(nodeAnimation)));
	movingNode.classList.add(moveName);
	// a picture that turns without end is waited for by nobody
	const nodeAnimations = movingNode.getAnimations({ subtree: true }).filter((nodeAnimation) => !ownAnimations.has(nodeAnimation) && nodeAnimation.effect.getComputedTiming().endTime !== Infinity);
	nodeAnimations.forEach((nodeAnimation) => moveAnimations.add(nodeAnimation));
	const sightWatch = new AbortController();
	const endMove = () => {
		if (!sightWatch.signal.aborted) {
			sightWatch.abort();
			movingNode.classList.remove(moveName);
			afterMove();
		}
	};
	// a page out of sight holds every motion still, and its end would never come
	if (nodeAnimations.length === 0 || document.hidden) {
		endMove();
	} else {
		document.addEventListener("visibilitychange", endMove, { signal: sightWatch.signal });
		Promise.allSettled(nodeAnimations.map((nodeAnimation) => nodeAnimation.finished)).then(endMove);
	}
}
