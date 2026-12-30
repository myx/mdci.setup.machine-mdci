// How a phone number is grouped in its country. See docs/fields.md, `phone`.

/** The calling codes by the groups of their mobile numbers, as the metadata of libphonenumber gives them. No code is the beginning of another. */
const CODES_BY_GROUPS = {
	"1-2-2-2-2": "212 237 33 377",
	"1-2-4-4": "54",
	"1-3-3": "248 291",
	"1-3-4": "599 95",
	"1-4-4": "56 962",
	"1-5": "672",
	"1-7": "252 53",
	"1-8": "31",
	"2-2-2": "298 299 508 681 687",
	"2-2-2-2": "222 223 226 227 228 235 236 241 253 257 378 45 47 689 975",
	"2-2-2-2-2": "229",
	"2-2-2-4": "225",
	"2-2-3-2": "261",
	"2-2-3-3": "856",
	"2-2-4": "509",
	"2-3": "682",
	"2-3-2-2": "221 375 41 46 994 998",
	"2-3-3": "216 267 359 371 382 383 386 387 389 598 855 961",
	"2-3-4": "231 233 242 249 251 258 263 264 27 353 355 36 380 385 593 60 64 66 93 94 966 971 972 992",
	"2-4": "688",
	"2-4-4": "81 82",
	"2-5": "677 685",
	"2-5-4": "55",
	"2-6": "232 357 374 993",
	"2-7": "218 260 358 381",
	"2-8": "20",
	"3": "211 240 243 244 245 247 250 255 290 351 352 376 40 420 421 423 48 500 51 61 62 686 690 84 886 963 967 970 996",
	"3-2-2": "238 269",
	"3-2-2-2": "213 224 262 265 32 34 590 594 596 995",
	"3-2-3": "373",
	"3-3-2-2": "7 90",
	"3-3-4": "1 234 30 39 52 63 850 964 98",
	"3-4": "220 239 246 297 354 501 592 597 673 674 676 678 679 680 683 691 692 960",
	"3-4-4": "86",
	"3-5": "350 370 965",
	"3-6": "254 256 43 595",
	"3-7": "57 58 92 977",
	"4-4": "230 266 268 356 372 502 503 504 505 506 507 65 670 675 852 853 968 973 974 976",
	"4-6": "44 880",
	"4-7": "49",
	"5-5": "91",
	"8": "591"
};
const groupsByCode = new Map(Object.entries(CODES_BY_GROUPS).flatMap(([groupText, codeText]) => codeText.split(" ").map((callingCode) => [callingCode, groupText.split("-").map(Number)])));

/** `+` where it leads, and the digits. */
export const plainPhone = (typedText) => typedText.replace(/[^\d+]/g, "").replace(/(?!^)\+/g, "");

/** The format of a plain number for `formatText`: `+` with the calling code, and then the groups. A number of an unknown code, and one with no `+`, has groups of three. */
export function phoneFormat(plainNumber) {
	if (!plainNumber.startsWith("+")) {
		return { groups: [3] };
	}
	const codeLength = [1, 2, 3].find((digitCount) => groupsByCode.has(plainNumber.slice(1, 1 + digitCount))) ?? 3;
	return { groups: [1 + codeLength, ...groupsByCode.get(plainNumber.slice(1, 1 + codeLength)) ?? [3]] };
}
