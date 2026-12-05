/* Rocket-local page side of the host bridge.
   This is not a shared library. scripts/bridge/message_envelope.gd is the other copy. */
(function (root) {
  var VERSION = 1;
  var GAME = "rocket";
  var MAX_QUEUE = 32;

  function Envelope() {
    this.peerReady = false;
    this._out = [];
    this._in = [];
    this._next = 1;
  }

  Envelope.prototype.make = function (kind, payload) {
    var message = {
      v: VERSION,
      game: GAME,
      kind: kind,
      id: String(this._next),
      payload: payload || {},
    };
    this._next += 1;
    return message;
  };

  Envelope.prototype.enqueue = function (message) {
    if (!message || message.game !== GAME || message.v !== VERSION) {
      return [];
    }
    if (!this.peerReady) {
      this._push(this._out, message);
      return [];
    }
    return [message];
  };

  Envelope.prototype.receive = function (message) {
    if (!message || message.game !== GAME) {
      return { ok: false, error: "namespace", deliver: [], flush: [] };
    }
    if (message.v !== VERSION) {
      return { ok: false, error: "version", deliver: [], flush: [] };
    }
    if (message.kind === "ready") {
      this.peerReady = true;
      var deliver = [message].concat(this._in);
      this._in = [];
      var flush = this._out.slice();
      this._out = [];
      return { ok: true, error: "", deliver: deliver, flush: flush };
    }
    if (!this.peerReady) {
      this._push(this._in, message);
      return { ok: true, error: "", deliver: [], flush: [] };
    }
    return { ok: true, error: "", deliver: [message], flush: [] };
  };

  Envelope.prototype._push = function (queue, message) {
    if (queue.length >= MAX_QUEUE) {
      queue.shift();
    }
    queue.push(message);
  };

  root.RocketEnvelope = Envelope;
})(window);
