// Keyed collections of plain records, and nothing of the service or of the screens. See README.

/** Whether two values of JSON are the same, whatever the order of the fields. */
function isSame(oneValue, otherValue) {
	if (Object.is(oneValue, otherValue)) {
		return true;
	}
	if (typeof oneValue !== "object" || typeof otherValue !== "object" || oneValue === null || otherValue === null) {
		return false;
	}
	if (Array.isArray(oneValue) !== Array.isArray(otherValue)) {
		return false;
	}
	const fieldNames = Object.keys(oneValue);
	return fieldNames.length === Object.keys(otherValue).length
		&& fieldNames.every((fieldName) => Object.hasOwn(otherValue, fieldName) && isSame(oneValue[fieldName], otherValue[fieldName]));
}

/**
 * Collections of records, each record under its key.
 *
 * A record is never changed in place: a change makes a new object, and a record that did not change stays the same object.
 * So a view compares records by identity.
 *
 * Event `change`: the changes of one turn come together. `detail` is a Map of the collection name to the Set of the keys changed.
 */
export class Model extends EventTarget {
	#keyFields;
	#recordMaps = new Map();
	#changedKeys = null;

	/** `keyFields` names the key of a collection where it is not `id`: `{ people: "address" }`. */
	constructor({ keyFields = {} } = {}) {
		super();
		this.#keyFields = new Map(Object.entries(keyFields));
	}

	/** The records of a collection, in their order. A collection nobody filled is empty. */
	all(collectionName) {
		return [...(this.#recordMaps.get(collectionName)?.values() ?? [])];
	}

	/** One record, or null. */
	get(collectionName, recordKey) {
		return this.#recordMaps.get(collectionName)?.get(String(recordKey)) ?? null;
	}

	/** Replace the whole model, as a new session does. A collection that `collectionData` does not name becomes empty. */
	load(collectionData) {
		for (const collectionName of new Set([...this.#recordMaps.keys(), ...Object.keys(collectionData)])) {
			this.fill(collectionName, collectionData[collectionName] ?? []);
		}
	}

	/** Replace one collection, in the order given. */
	fill(collectionName, recordList) {
		const oldRecords = this.#recordsOf(collectionName);
		const newRecords = new Map();
		for (const recordData of recordList) {
			const recordKey = this.#keyOf(collectionName, recordData);
			const oldRecord = oldRecords.get(recordKey);
			const isKept = oldRecord !== undefined && isSame(oldRecord, recordData);
			newRecords.set(recordKey, isKept ? oldRecord : Object.freeze({ ...recordData }));
			isKept || this.#noteChange(collectionName, recordKey);
		}
		// a record that went has no place any more, so this tells of it too
		const newOrder = [...newRecords.keys()];
		[...oldRecords.keys()].forEach((recordKey, recordIndex) => {
			newOrder[recordIndex] === recordKey || this.#noteChange(collectionName, recordKey);
		});
		this.#recordMaps.set(collectionName, newRecords);
	}

	/** Add a record, or merge the given fields into it. A field that is not given stays. */
	put(collectionName, recordData) {
		const recordKey = this.#keyOf(collectionName, recordData);
		const oldRecord = this.get(collectionName, recordKey);
		const newRecord = { ...oldRecord, ...recordData };
		if (oldRecord !== null && isSame(oldRecord, newRecord)) {
			return oldRecord;
		}
		this.#recordsOf(collectionName).set(recordKey, Object.freeze(newRecord));
		this.#noteChange(collectionName, recordKey);
		return newRecord;
	}

	/** Remove a record. Returns whether there was one. */
	drop(collectionName, recordKey) {
		const wasThere = this.#recordsOf(collectionName).delete(String(recordKey));
		wasThere && this.#noteChange(collectionName, String(recordKey));
		return wasThere;
	}

	#recordsOf(collectionName) {
		if (!this.#recordMaps.has(collectionName)) {
			this.#recordMaps.set(collectionName, new Map());
		}
		return this.#recordMaps.get(collectionName);
	}

	#keyOf(collectionName, recordData) {
		const keyField = this.#keyFields.get(collectionName) ?? "id";
		const recordKey = recordData[keyField];
		if (recordKey === undefined || recordKey === null || recordKey === "") {
			throw new TypeError(`mlt: a record of '${collectionName}' has no '${keyField}'`);
		}
		return String(recordKey);
	}

	#noteChange(collectionName, recordKey) {
		if (this.#changedKeys === null) {
			this.#changedKeys = new Map();
			queueMicrotask(() => {
				const changedKeys = this.#changedKeys;
				this.#changedKeys = null;
				this.dispatchEvent(new CustomEvent("change", { detail: changedKeys }));
			});
		}
		if (!this.#changedKeys.has(collectionName)) {
			this.#changedKeys.set(collectionName, new Set());
		}
		this.#changedKeys.get(collectionName).add(recordKey);
	}
}
