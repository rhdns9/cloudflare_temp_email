function toIso(dt) {
	return new Date(dt).toISOString();
}

function addDays(base, days) {
	const d = new Date(base);
	d.setDate(d.getDate() + days);
	return d;
}

module.exports = { toIso, addDays };