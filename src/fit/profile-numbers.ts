// Global message numbers fit-file-parser 7.2.0's profile maps to a name. An unmapped raw message
// with one of these numbers is a known message carrying unknown fields; any other number is a
// wholly unknown message, which Raw lists as "unknown_<num>". A unit test keeps this in sync.
export const PROFILE_MESSAGE_NUMBERS: ReadonlySet<number> = new Set([
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 15, 18, 19, 20, 21, 23, 26, 27, 28, 30, 31, 32, 33, 34,
  35, 37, 38, 39, 49, 51, 53, 55, 72, 78, 79, 80, 81, 82, 101, 103, 104, 105, 106, 127, 128, 129,
  131, 132, 140, 142, 145, 148, 149, 150, 151, 158, 159, 160, 161, 162, 164, 165, 167, 169, 174,
  177, 178, 184, 185, 186, 187, 188, 200, 201, 202, 206, 207, 208, 209, 210, 211, 216, 225, 227,
  229, 258, 259, 262, 264, 268, 269, 275, 285, 289, 290, 297, 302, 304, 305, 306, 307, 308, 312,
  313, 314, 315, 317, 319, 323, 346, 370, 371, 372, 375, 376, 387, 388, 389, 393, 398, 409, 412,
  470, 471,
]);
