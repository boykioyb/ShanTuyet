/**
 * Geometry of the final cup, shared by the cup and its tea. Hand-thrown: nothing here is a true ellipse.
 */
export const CUP = { x: 7100, y: 690, rx: 75, ry: 17 };

/** The lip, clockwise from the left end: front (near) half, then the far half. */
export const LIP_FRONT = [[7025, 689], [7032, 698], [7050, 705], [7076, 708.5], [7103, 707.5], [7130, 704], [7154, 699.5], [7170, 693.5], [7176, 688]];
export const LIP_FAR = [[7176, 688], [7167, 680.5], [7146, 675.5], [7119, 672.5], [7092, 673.8], [7066, 675], [7043, 678.5], [7029, 683.5], [7025, 689]];

/** Outer silhouette, foot included (used for the paper knock). */
export const CUP_BODY = [
  ...LIP_FAR.slice().reverse(), [7175, 699], [7172, 714], [7164, 736], [7150, 755], [7137, 767], [7136, 776], [7122, 781], [7100, 782], [7078, 780.5], [7066, 776], [7064, 768],
  [7050, 756], [7037, 736], [7029, 713],
];

/** The tea's surface, a little below the lip; centre (7100, 694). */
export const SURFACE = [[7036, 694], [7044, 689], [7063, 685], [7089, 683.2], [7117, 683.6], [7143, 686], [7159, 690], [7165, 694], [7156, 699.5], [7135, 703.2], [7108, 704.8], [7082, 703.8], [7058, 701.5], [7042, 698]];
