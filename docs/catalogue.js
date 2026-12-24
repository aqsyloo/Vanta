// src/continuum.ts
var e = [
	"Helix",
	"Tidal Glass",
	"Blue Hour",
	"Copper Dunes",
	"Opaline",
	"Echo Chamber",
	"Solaris",
	"Viridian",
	"Prism",
	"Vesper Drive",
	"Cloud Atlas",
	"Silica",
	"Bloom",
	"Cinder",
	"Highline",
	"Frost Moon",
	"Alloy",
	"Orbitals",
	"Lanterns",
	"Cathedral"
], t = [
	"#ae9aff",
	"#efb0c5",
	"#8aceff",
	"#ffa479",
	"#f0b2f6",
	"#be99ff",
	"#ff9f72",
	"#7fdcc6",
	"#cfd6ff",
	"#ff87bc",
	"#ffb5a1",
	"#c9d49e",
	"#df95fd",
	"#ff7b5f",
	"#80d7ec",
	"#91d5fb",
	"#b3c9df",
	"#92bdff",
	"#ff996f",
	"#deb775"
];
function n(t) {
	return typeof t != "number" || !Number.isInteger(t) || t < 1 ? 0 : (t - 1) % e.length + 1;
}
function r(e, t) {
	return (t ? [
		6,
		8,
		12,
		19,
		17
	] : [
		18,
		3,
		11,
		2,
		15
	])[e < 6 ? 0 : e < 10 ? 1 : e < 17 ? 2 : e < 21 ? 3 : 4];
}
export { t as colors, n as sceneId, e as scenes, r as scheduled };
