// Records every TCP connect() the process makes as "host:port" lines in $EXAONE_CONNECT_LOG; with
// EXAONE_CONNECT_BLOCK=1 it refuses anything but loopback, after logging it.
const net = require("node:net");
const tls = require("node:tls");
const fs = require("node:fs");

function wrap(original) {
	return function (...args) {
		const [first] = args;
		const target = typeof first === "object" && first !== null ? `${first.host ?? first.ip ?? "?"}:${first.port ?? ""}` : String(first);
		fs.appendFileSync(process.env.EXAONE_CONNECT_LOG, `${target}\n`);
		if (process.env.EXAONE_CONNECT_BLOCK === "1" && !/^(127\.0\.0\.1|localhost|::1):\d*$/.test(target)) throw new Error(`blocked connect to ${target}`);
		return original.apply(this, args);
	};
}

net.Socket.prototype.connect = wrap(net.Socket.prototype.connect);
net.connect = wrap(net.connect);
net.createConnection = wrap(net.createConnection);
tls.connect = wrap(tls.connect);
