/* Blockly blocks for a Rocket flight program. Compiles to the instruction list
   in docs/ARCHITECTURE.md. */
(function () {
  var envelope = new RocketEnvelope();
  var workspace = null;

  var SENSOR_LABELS = {
    altitude: ["barometric altitude (m)", "altitude"],
    vertical_speed: ["vertical speed (m/s)", "vertical_speed"],
    fuel_percent: ["fuel (%)", "fuel_percent"],
  };
  var activeSensors = [
    SENSOR_LABELS.altitude,
    SENSOR_LABELS.vertical_speed,
    SENSOR_LABELS.fuel_percent,
  ];

  function sensorMenu() {
    if (!activeSensors.length) {
      return [SENSOR_LABELS.fuel_percent];
    }
    return activeSensors;
  }
  var COMPARISONS = [
    [">=", ">="],
    ["<=", "<="],
    [">", ">"],
    ["<", "<"],
    ["=", "=="],
  ];

  function defineBlocks() {
    Blockly.Blocks["rocket_throttle"] = {
      init: function () {
        this.appendDummyInput()
          .appendField("set throttle")
          .appendField(new Blockly.FieldNumber(100, 0, 100, 1), "PCT")
          .appendField("%");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(40);
        this.setTooltip("How hard the live engine burns. 0% is off.");
      },
    };
    Blockly.Blocks["rocket_wait"] = {
      init: function () {
        this.appendDummyInput()
          .appendField("wait")
          .appendField(new Blockly.FieldNumber(1, 0, 120, 0.1), "SEC")
          .appendField("seconds");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(210);
        this.setTooltip("Keep the current throttle for this long.");
      },
    };
    Blockly.Blocks["rocket_wait_until"] = {
      init: function () {
        this.appendDummyInput()
          .appendField("wait until")
          .appendField(new Blockly.FieldDropdown(sensorMenu), "SENSOR")
          .appendField(new Blockly.FieldDropdown(COMPARISONS), "CMP")
          .appendField(new Blockly.FieldNumber(0, -10000, 10000, 0.1), "VAL");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(260);
        this.setTooltip("Hold here until the reading matches. Altitude is barometric. Vertical speed is positive upward, and negative means past apogee.");
      },
    };
    Blockly.Blocks["rocket_stage"] = {
      init: function () {
        this.appendDummyInput().appendField("stage");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(20);
        this.setTooltip("Drop the live engine and the tanks on its stage.");
      },
    };
    Blockly.Blocks["rocket_chute"] = {
      init: function () {
        this.appendDummyInput().appendField("deploy parachute");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(345);
        this.setTooltip("Start opening the parachute. It fills over 1.2 seconds, and drag starts at zero.");
      },
    };
    Blockly.Blocks["rocket_kp"] = {
      init: function () {
        this.appendDummyInput()
          .appendField("set Kp")
          .appendField(new Blockly.FieldNumber(0, 0, 3, 0.05), "GAIN");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(20);
        this.setTooltip("Proportional gimbal gain. The sim uses radians. 0.40 with damping is the calm hold.");
      },
    };
    Blockly.Blocks["rocket_kd"] = {
      init: function () {
        this.appendDummyInput()
          .appendField("set Kd")
          .appendField(new Blockly.FieldNumber(0, 0, 1, 0.05), "GAIN")
          .appendField("s");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(20);
        this.setTooltip("Derivative gimbal gain in seconds. The sim uses radians per second.");
      },
    };
    Blockly.Blocks["rocket_if"] = {
      init: function () {
        this.appendDummyInput()
          .appendField("if")
          .appendField(new Blockly.FieldDropdown(sensorMenu), "SENSOR")
          .appendField(new Blockly.FieldDropdown(COMPARISONS), "CMP")
          .appendField(new Blockly.FieldNumber(0, -10000, 10000, 0.1), "VAL");
        this.appendStatementInput("THEN").appendField("then");
        this.appendStatementInput("ELSE").appendField("else");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(140);
        this.setTooltip("Run one of the two stacks from the reading right now. Altitude is the barometric altimeter, not GPS.");
      },
    };
  }

  function conditionFields(block) {
    var sensor = block.getFieldValue("SENSOR");
    var value = Number(block.getFieldValue("VAL"));
    if (sensor === "fuel_percent") {
      sensor = "fuel_fraction";
      value = value / 100;
    }
    return {
      sensor: sensor,
      cmp: block.getFieldValue("CMP"),
      value: value,
    };
  }

  function compileBlock(block) {
    if (!block) {
      return [];
    }
    var ops = [];
    if (block.type === "rocket_throttle") {
      ops.push({ op: "set_throttle", value: Number(block.getFieldValue("PCT")) / 100 });
    } else if (block.type === "rocket_wait") {
      ops.push({ op: "wait", seconds: Number(block.getFieldValue("SEC")) });
    } else if (block.type === "rocket_wait_until") {
      var wait = conditionFields(block);
      wait.op = "wait_until";
      ops.push(wait);
    } else if (block.type === "rocket_kp") {
      ops.push({ op: "set_kp", value: Number(block.getFieldValue("GAIN")) });
    } else if (block.type === "rocket_kd") {
      ops.push({ op: "set_kd", value: Number(block.getFieldValue("GAIN")) });
    } else if (block.type === "rocket_stage") {
      ops.push({ op: "stage" });
    } else if (block.type === "rocket_chute") {
      ops.push({ op: "deploy_parachute" });
    } else if (block.type === "rocket_if") {
      var choice = conditionFields(block);
      choice.op = "if";
      choice.then = compileChain(block.getInputTargetBlock("THEN"));
      choice.else = compileChain(block.getInputTargetBlock("ELSE"));
      ops.push(choice);
    }
    return ops.concat(compileBlock(block.getNextBlock()));
  }

  function compileChain(block) {
    return compileBlock(block);
  }

  function compileWorkspace() {
    var tops = workspace.getTopBlocks(true);
    var ops = [];
    tops.forEach(function (block) {
      ops = ops.concat(compileBlock(block));
    });
    return ops;
  }

  function loadXml(text) {
    workspace.clear();
    if (!text) {
      return;
    }
    var dom = Blockly.Xml.textToDom(text);
    Blockly.Xml.domToWorkspace(dom, workspace);
    scheduleReveal();
  }

  function stackScreenRect(block) {
    var left = Infinity;
    var top = Infinity;
    var right = -Infinity;
    var bottom = -Infinity;
    var current = block;
    while (current) {
      var rect = current.getSvgRoot().getBoundingClientRect();
      if (rect.width || rect.height) {
        left = Math.min(left, rect.left);
        top = Math.min(top, rect.top);
        right = Math.max(right, rect.right);
        bottom = Math.max(bottom, rect.bottom);
      }
      current = current.getNextBlock();
    }
    if (!isFinite(left)) {
      return null;
    }
    return { left: left, top: top, right: right, bottom: bottom, width: right - left, height: bottom - top };
  }

  // Keep the toolbox at the normal workspace scale. A previous pass scaled
  // the whole workspace to squeeze the starter in, which also shrank the flyout.
  // Slide the loaded stack into the open strip beside the flyout instead.
  function revealProgram() {
    if (!workspace) {
      return;
    }
    Blockly.svgResize(workspace);
    var normal = workspace.options && workspace.options.zoomOptions
      ? workspace.options.zoomOptions.startScale
      : 0.9;
    if (!normal || normal < 0.75) {
      normal = 0.9;
    }
    if (Math.abs(workspace.scale - normal) > 0.02) {
      workspace.setScale(normal);
    }
    var tops = workspace.getTopBlocks(false);
    if (!tops.length) {
      return;
    }
    var host = document.getElementById("blocklyDiv");
    if (!host) {
      return;
    }
    var hostRect = host.getBoundingClientRect();
    var flyout = workspace.getFlyout && workspace.getFlyout();
    var flyRect = flyout && flyout.svgGroup_ ? flyout.svgGroup_.getBoundingClientRect() : null;
    var viewLeft = flyRect && flyRect.width > 8 ? flyRect.right : hostRect.left;
    var viewRight = hostRect.right - 52;
    var viewTop = hostRect.top + 8;
    var viewBottom = hostRect.bottom - 20;
    if (viewRight - viewLeft < 36 || viewBottom - viewTop < 36) {
      return;
    }
    var block = tops[0];
    var rect = stackScreenRect(block);
    if (!rect) {
      return;
    }
    if (rect.left >= viewLeft + 4 && rect.right <= viewRight - 2 && rect.top >= viewTop && rect.bottom <= viewBottom - 2) {
      return;
    }
    var dx = (viewLeft + 10 - rect.left) / workspace.scale;
    var dy = (viewTop + 8 - rect.top) / workspace.scale;
    var nextRight = rect.right + dx * workspace.scale;
    if (nextRight > viewRight - 4) {
      dx -= (nextRight - (viewRight - 4)) / workspace.scale;
    }
    block.moveBy(dx, dy);
  }

  function scheduleReveal() {
    revealProgram();
    window.requestAnimationFrame(revealProgram);
    window.setTimeout(revealProgram, 60);
    window.setTimeout(revealProgram, 240);
    window.setTimeout(revealProgram, 600);
  }

  var seen = {};

  function post(message) {
    if (window.ipc && typeof window.ipc.postMessage === "function") {
      window.ipc.postMessage(JSON.stringify(message));
      return;
    }
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(message, "*");
    }
  }

  function sendQueued(kind, payload) {
    envelope.enqueue(envelope.make(kind, payload)).forEach(post);
  }

  function handle(message) {
    if (!message || message.kind === "ready") {
      return;
    }
    if (message.kind === "set_workspace") {
      var payload = message.payload || {};
      if (payload.sensors && payload.sensors.length) {
        var nextSensors = [];
        payload.sensors.forEach(function (id) {
          if (SENSOR_LABELS[id]) {
            nextSensors.push(SENSOR_LABELS[id]);
          }
        });
        if (nextSensors.length) {
          activeSensors = nextSensors;
        }
      }
      if (workspace && payload.blocks && payload.blocks.length) {
        var toolboxText = "<xml>";
        payload.blocks.forEach(function (type) {
          toolboxText += '<block type="' + type + '"></block>';
        });
        toolboxText += "</xml>";
        workspace.updateToolbox(Blockly.utils.xml.textToDom(toolboxText));
      }
      loadXml(payload.xml || "");
      return;
    }
    if (message.kind === "request_program") {
      var requestId = (message.payload && message.payload.request_id) || message.id;
      sendQueued("program", {
        request_id: requestId,
        ops: compileWorkspace(),
        xml: Blockly.Xml.domToText(Blockly.Xml.workspaceToDom(workspace)),
      });
    }
  }

  function take(raw) {
    var message = raw;
    if (typeof raw === "string") {
      try {
        message = JSON.parse(raw);
      } catch (error) {
        return;
      }
    }
    if (!message || message.game !== "rocket") {
      return;
    }
    var key = String(message.id) + ":" + String(message.kind);
    if (seen[key]) {
      return;
    }
    seen[key] = true;
    var result = envelope.receive(message);
    (result.flush || []).forEach(post);
    (result.deliver || []).forEach(handle);
  }

  function onHostMessage(event) {
    take(event.data);
  }

  function boot() {
    defineBlocks();
    workspace = Blockly.inject("blocklyDiv", {
      renderer: "zelos",
      theme: Blockly.Themes.RocketDark,
      toolbox: document.getElementById("toolbox"),
      trashcan: true,
      media: "media/",
      zoom: { controls: true, wheel: true, startScale: 0.9 },
      move: { scrollbars: true, drag: true, wheel: true },
    });
    window.addEventListener("resize", function () {
      Blockly.svgResize(workspace);
      revealProgram();
    });
    window.rocketTake = take;
    (window.rocketInbox || []).splice(0).forEach(take);
    if (!(window.ipc && window.ipc.postMessage)) {
      window.addEventListener("message", onHostMessage);
    }
    post(envelope.make("ready", { role: "blockly" }));
    var retry = setInterval(function () {
      if (envelope.peerReady) {
        clearInterval(retry);
        return;
      }
      post(envelope.make("ready", { role: "blockly" }));
    }, 400);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
