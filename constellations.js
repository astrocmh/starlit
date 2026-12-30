// Real constellations, in the order they are collected.
// Star positions come from the HYG star database (astronexus.com, CC BY-SA 4.0),
// drawn as seen from Earth with north up, on a 300 by 220 canvas.
// stars: [x, y] in the order they light up. lines: pairs of star numbers, from 0.

export const CONSTELLATIONS = [
  {
    name: "Cassiopeia", meaning: "the queen",
    stars: [[30, 36], [84, 111], [153, 105], [197, 184], [270, 124]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    name: "The Big Dipper", meaning: "part of the Great Bear",
    stars: [[30, 168], [79, 123], [121, 120], [173, 112], [204, 142], [270, 102], [252, 52]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]],
  },
  {
    name: "Orion", meaning: "the hunter",
    stars: [[109, 51], [170, 59], [156, 113], [147, 121], [138, 127], [124, 190], [191, 178], [149, 30]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 5], [5, 6], [6, 2], [7, 0], [7, 1]],
  },
  {
    name: "Cygnus", meaning: "the swan",
    stars: [[93, 30], [123, 79], [170, 126], [225, 190], [185, 32], [75, 134]],
    lines: [[0, 1], [1, 2], [2, 3], [1, 4], [1, 5]],
  },
  {
    name: "Lyra", meaning: "the harp",
    stars: [[208, 30], [169, 62], [141, 173], [92, 190], [118, 80]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]],
  },
  {
    name: "Leo", meaning: "the lion",
    stars: [[270, 70], [256, 53], [213, 76], [207, 105], [232, 129], [231, 167], [102, 138], [30, 140], [105, 97]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 3], [8, 6]],
  },
  {
    name: "Delphinus", meaning: "the dolphin",
    stars: [[204, 190], [169, 81], [152, 37], [96, 30], [121, 65]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 1]],
  },
  {
    name: "Corona Borealis", meaning: "the northern crown",
    stars: [[225, 30], [260, 97], [216, 170], [162, 183], [116, 190], [63, 165], [40, 74]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]],
  },
  {
    name: "Gemini", meaning: "the twins",
    stars: [[255, 124], [235, 125], [185, 101], [123, 49], [72, 30], [45, 68], [66, 81], [100, 133], [138, 148], [203, 190]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9]],
  },
  {
    name: "The Little Dipper", meaning: "home of the North Star",
    stars: [[141, 30], [130, 62], [125, 102], [144, 140], [175, 167], [160, 190], [126, 156]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]],
  },
  {
    name: "Pegasus", meaning: "the winged horse",
    stars: [[270, 161], [227, 187], [175, 158], [139, 130], [141, 47], [46, 33], [30, 125]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 3]],
  },
  {
    name: "The Southern Cross", meaning: "seen from the south",
    stars: [[150, 30], [164, 190], [94, 101], [206, 75]],
    lines: [[0, 1], [2, 3]],
  },
  {
    name: "Boötes", meaning: "the herdsman",
    stars: [[216, 190], [179, 186], [129, 128], [84, 80], [107, 30], [149, 47], [150, 105]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1]],
  },
  {
    name: "Scorpius", meaning: "the scorpion",
    stars: [[226, 75], [227, 51], [221, 30], [192, 69], [179, 74], [169, 86], [148, 127], [146, 152], [143, 181], [121, 188], [89, 190], [73, 172], [79, 164], [89, 149]],
    lines: [[0, 1], [1, 2], [1, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13]],
  },
];
