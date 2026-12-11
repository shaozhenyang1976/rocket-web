/* Blockly blocks for a Rocket flight program. Compiles to the instruction list
   in docs/ARCHITECTURE.md. */
(function () {
  var envelope = new RocketEnvelope();
  var workspace = null;

  var SENSOR_LABELS = {
    altitude: ["barometric altitude (m)", "altitude"],
    vertical_speed: ["vertical speed (m/s)", "vertical_speed"],
    fuel_percent: ["fuel (%)", "fuel_percent"],
    theta_rad: ["pitch angle (rad)", "theta_rad"],
    omega_rad: ["pitch rate (rad/s)", "omega_rad"],
    x_m: ["horizontal position x (m)", "x_m"],
    vx_mps: ["horizontal velocity vx (m/s)", "vx_mps"],
    accel_reading: ["accelerometer reading (m/s²)", "accel_reading"],
    baro_reading: ["barometer reading (m)", "baro_reading"],
    gps_altitude: ["GPS altitude (m)", "gps_altitude"],
    gps_x: ["GPS horizontal position (m)", "gps_x"],
    gyro_reading: ["gyroscope rate (°/s)", "gyro_reading"],
  };
  var activeSensors = [
    SENSOR_LABELS.altitude,
    SENSOR_LABELS.vertical_speed,
    SENSOR_LABELS.fuel_percent,
  ];
  var activeReporters = [
    ["altitude (m)", "altitude"],
    ["vertical speed (m/s)", "vertical_speed"],
    ["fuel (%)", "fuel_percent"],
  ];
  var conditionDefault = null;
  var toolboxOpen = true;

  function rocketColour(hue) {
    var table = window.RocketColours || {};
    return table[hue] || "#FFC107";
  }

  function channel(value) {
    var scaled = value / 255;
    return scaled <= 0.04045 ? scaled / 12.92 : Math.pow((scaled + 0.055) / 1.055, 2.4);
  }

  function inkFor(hex) {
    var rgb = Blockly.utils && Blockly.utils.colour ? Blockly.utils.colour.hexToRgb(hex) : null;
    if (!rgb) {
      return "#1A1206";
    }
    var luminance = 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
    var dark = (luminance + 0.05) / 0.05;
    var white = 1.05 / (luminance + 0.05);
    return dark >= white ? "#1A1206" : "#FFFFFF";
  }

  function paintTexts(surface) {
    if (!surface || !surface.getAllBlocks) {
      return;
    }
    var blocks = surface.getAllBlocks(false);
    for (var i = 0; i < blocks.length; i++) {
      var root = blocks[i].getSvgRoot && blocks[i].getSvgRoot();
      if (!root) {
        continue;
      }
      var ink = inkFor(blocks[i].getColour());
      var texts = root.querySelectorAll("text.blocklyText");
      for (var t = 0; t < texts.length; t++) {
        var parent = texts[t].parentNode;
        if (!parent || !parent.classList) {
          continue;
        }
        if (parent.classList.contains("blocklyEditableText") || parent.classList.contains("blocklyNonEditableText")) {
          continue;
        }
        texts[t].style.fill = ink;
      }
    }
  }

  function paintAll() {
    if (!workspace) {
      return;
    }
    paintTexts(workspace);
    var flyout = workspace.getFlyout && workspace.getFlyout(true);
    if (flyout && flyout.getWorkspace) {
      paintTexts(flyout.getWorkspace());
    }
  }

  function applyToolbox(open) {
    toolboxOpen = !!open;
    if (!workspace) {
      return;
    }
    var flyout = workspace.getFlyout(true);
    if (!flyout) {
      paintAll();
      return;
    }
    if (toolboxOpen) {
      if (!flyout.isVisible()) {
        var tree = workspace.options && workspace.options.languageTree;
        if (tree) {
          flyout.show(tree);
        } else {
          flyout.setVisible(true);
        }
      }
    } else {
      if (flyout.isVisible()) {
        flyout.hide();
      }
      flyout.width_ = 0;
    }
    Blockly.svgResize(workspace);
    scheduleReveal();
  }

  function sensorMenu() {
    if (!activeSensors.length) {
      return [SENSOR_LABELS.fuel_percent];
    }
    return activeSensors;
  }

  function reporterMenu() {
    if (!activeReporters.length) {
      return [["altitude (m)", "altitude"]];
    }
    return activeReporters;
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
        this.setColour(rocketColour(40));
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
        this.setColour(rocketColour(210));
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
        this.setColour(rocketColour(260));
        this.setTooltip("Hold here until the reading matches. Altitude is barometric. Vertical speed is positive upward, and negative means past apogee.");
      },
    };
    Blockly.Blocks["rocket_stage"] = {
      init: function () {
        this.appendDummyInput().appendField("stage");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(rocketColour(20));
        this.setTooltip("Drop the live engine and the tanks on its stage.");
      },
    };
    Blockly.Blocks["rocket_chute"] = {
      init: function () {
        this.appendDummyInput().appendField("deploy parachute");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(rocketColour(345));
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
        this.setColour(rocketColour(20));
        this.setTooltip("Proportional gimbal gain. The sim uses radians.");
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
        this.setColour(rocketColour(20));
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
        this.setColour(rocketColour(140));
        this.setTooltip("Run one of the two stacks from the reading right now. Altitude is the barometric altimeter, not GPS.");
      },
    };
    Blockly.Blocks["rocket_when_launched"] = {
      init: function () {
        this.appendDummyInput().appendField("when launched");
        this.appendStatementInput("DO").appendField("do");
        this.setColour(rocketColour(48));
        this.setTooltip("Run this stack once when the flight starts. Blocks that are not attached to a hat do not run.");
      },
    };
    Blockly.Blocks["rocket_every_tick"] = {
      init: function () {
        this.appendDummyInput().appendField("every tick");
        this.appendStatementInput("DO").appendField("do");
        this.setColour(rocketColour(48));
        this.setTooltip("Run this stack 10 times a second and hold the command between ticks. Physics still steps 50 times a second. Only a hat runs.");
      },
    };
    Blockly.Blocks["rocket_repeat"] = {
      init: function () {
        this.appendDummyInput()
          .appendField("repeat")
          .appendField(new Blockly.FieldNumber(2, 0, 30, 1), "COUNT")
          .appendField("times");
        this.appendStatementInput("DO").appendField("do");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(rocketColour(120));
        this.setTooltip("Run the stack this many times. A wait inside it lets the rocket keep flying.");
      },
    };
    Blockly.Blocks["rocket_repeat_until"] = {
      init: function () {
        this.appendDummyInput()
          .appendField("repeat until")
          .appendField(new Blockly.FieldDropdown(sensorMenu), "SENSOR")
          .appendField(new Blockly.FieldDropdown(COMPARISONS), "CMP")
          .appendField(new Blockly.FieldNumber(0, -10000, 10000, 0.1), "VAL");
        this.appendStatementInput("DO").appendField("do");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(rocketColour(120));
        this.setTooltip("Run the stack until the reading matches, checking before each pass.");
      },
    };
    Blockly.Blocks["rocket_set_var"] = {
      init: function () {
        this.appendValueInput("VALUE")
          .setCheck("Number")
          .appendField("set")
          .appendField(new Blockly.FieldTextInput("value"), "NAME")
          .appendField("to");
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(rocketColour(330));
        this.setTooltip("Store a number under this name. Later blocks can read it.");
      },
    };
    Blockly.Blocks["rocket_var"] = {
      init: function () {
        this.appendDummyInput().appendField(new Blockly.FieldTextInput("value"), "NAME");
        this.setOutput(true, "Number");
        this.setColour(rocketColour(330));
        this.setTooltip("The number stored under this name. A new name reads as 0.");
      },
    };
    Blockly.Blocks["rocket_number"] = {
      init: function () {
        this.appendDummyInput().appendField(new Blockly.FieldNumber(0, -10000, 10000, 0.01), "NUM");
        this.setOutput(true, "Number");
        this.setColour(rocketColour(230));
        this.setTooltip("A number.");
      },
    };
    Blockly.Blocks["rocket_math"] = {
      init: function () {
        this.appendValueInput("A").setCheck("Number");
        this.appendDummyInput().appendField(new Blockly.FieldDropdown([
          ["+", "add"],
          ["-", "sub"],
          ["*", "mul"],
          ["/", "div"],
        ]), "OP");
        this.appendValueInput("B").setCheck("Number");
        this.setInputsInline(true);
        this.setOutput(true, "Number");
        this.setColour(rocketColour(230));
        this.setTooltip("Add, subtract, multiply, or divide two numbers.");
      },
    };
    Blockly.Blocks["rocket_compare"] = {
      init: function () {
        this.appendValueInput("A").setCheck("Number");
        this.appendDummyInput().appendField(new Blockly.FieldDropdown(COMPARISONS), "CMP");
        this.appendValueInput("B").setCheck("Number");
        this.setInputsInline(true);
        this.setOutput(true, "Number");
        this.setColour(rocketColour(120));
        this.setTooltip("1 when the comparison is true, and 0 when it is not.");
      },
    };
    Blockly.Blocks["rocket_neg"] = {
      init: function () {
        this.appendValueInput("VALUE").setCheck("Number").appendField("negative");
        this.setOutput(true, "Number");
        this.setColour(rocketColour(230));
        this.setTooltip("The same number with the opposite sign.");
      },
    };
    Blockly.Blocks["rocket_clip"] = {
      init: function () {
        this.appendValueInput("VALUE").setCheck("Number").appendField("clip");
        this.appendValueInput("LOW").setCheck("Number").appendField("between");
        this.appendValueInput("HIGH").setCheck("Number").appendField("and");
        this.setInputsInline(true);
        this.setOutput(true, "Number");
        this.setColour(rocketColour(230));
        this.setTooltip("Keep a number between the two ends.");
      },
    };
    Blockly.Blocks["rocket_to_deg"] = {
      init: function () {
        this.appendValueInput("VALUE").setCheck("Number").appendField("degrees from radians");
        this.setOutput(true, "Number");
        this.setColour(rocketColour(230));
        this.setTooltip("Turn a radian angle or rate into degrees. The gimbal law uses radians. The picture uses degrees.");
      },
    };
    Blockly.Blocks["rocket_sensor"] = {
      init: function () {
        this.appendDummyInput().appendField(new Blockly.FieldDropdown(reporterMenu), "SENSOR");
        this.setOutput(true, "Number");
        this.setColour(rocketColour(190));
        this.setTooltip("A live reading. Pitch angle and pitch rate are in radians.");
      },
    };
    Blockly.Blocks["rocket_throttle_to"] = {
      init: function () {
        this.appendValueInput("VALUE").setCheck("Number").appendField("set throttle to");
        this.appendDummyInput().appendField("%");
        this.setInputsInline(true);
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(rocketColour(40));
        this.setTooltip("Set the live engine from a number of percent. 0 is off and 100 is full.");
      },
    };
    Blockly.Blocks["rocket_gimbal"] = {
      init: function () {
        this.appendValueInput("VALUE").setCheck("Number").appendField("set gimbal");
        this.appendDummyInput().appendField("°");
        this.setInputsInline(true);
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(rocketColour(20));
        this.setTooltip("Aim the engine in degrees. The game stop holds it inside ±5°. This uses your own law, so the Kp and Kd blocks no longer steer.");
      },
    };
    Blockly.Blocks["rocket_target_pitch"] = {
      init: function () {
        this.appendValueInput("VALUE").setCheck("Number").appendField("set target pitch");
        this.appendDummyInput().appendField("deg");
        this.setInputsInline(true);
        this.setPreviousStatement(true);
        this.setNextStatement(true);
        this.setColour(rocketColour(20));
        this.setTooltip("Set the pitch the Kp/Kd inner loop tracks, in degrees. Keeps Kp and Kd running. Unlike set gimbal, this does not take over the nozzle by hand.");
      },
    };
  }

  function compileWorkspace() {
    if (typeof RocketCompile === "undefined") {
      return { ops: [], tick_ops: [] };
    }
    return RocketCompile.compileTops(workspace.getTopBlocks(true));
  }

  function xmlEscape(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function shadowNumber(name, value) {
    return '<value name="' + name + '"><shadow type="rocket_number"><field name="NUM">' + value + "</field></shadow></value>";
  }

  function toolboxBlock(type) {
    var inner = "";
    if ((type === "rocket_wait_until" || type === "rocket_if" || type === "rocket_repeat_until") && conditionDefault && conditionDefault.sensor) {
      inner += '<field name="SENSOR">' + xmlEscape(conditionDefault.sensor) + "</field>";
      inner += '<field name="CMP">' + xmlEscape(conditionDefault.cmp || "<=") + "</field>";
      inner += '<field name="VAL">' + xmlEscape(conditionDefault.value) + "</field>";
    }
    if (type === "rocket_math" || type === "rocket_compare") {
      inner += shadowNumber("A", "0") + shadowNumber("B", "0");
    } else if (type === "rocket_neg" || type === "rocket_to_deg" || type === "rocket_gimbal" || type === "rocket_target_pitch" || type === "rocket_throttle_to" || type === "rocket_set_var") {
      inner += shadowNumber("VALUE", "0");
    } else if (type === "rocket_clip") {
      inner += shadowNumber("VALUE", "0") + shadowNumber("LOW", "0") + shadowNumber("HIGH", "0");
    }
    return '<block type="' + type + '">' + inner + "</block>";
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
    var seen = [];
    function visit(current) {
      if (!current || seen.indexOf(current) !== -1) {
        return;
      }
      seen.push(current);
      var rect = current.getSvgRoot().getBoundingClientRect();
      if (rect.width || rect.height) {
        left = Math.min(left, rect.left);
        top = Math.min(top, rect.top);
        right = Math.max(right, rect.right);
        bottom = Math.max(bottom, rect.bottom);
      }
      var inputs = current.inputList || [];
      for (var i = 0; i < inputs.length; i++) {
        visit(current.getInputTargetBlock(inputs[i].name));
      }
      visit(current.getNextBlock());
    }
    visit(block);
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
    paintAll();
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
      paintAll();
      return;
    }
    var dx = (viewLeft + 10 - rect.left) / workspace.scale;
    var dy = (viewTop + 8 - rect.top) / workspace.scale;
    var nextRight = rect.right + dx * workspace.scale;
    if (nextRight > viewRight - 4) {
      dx -= (nextRight - (viewRight - 4)) / workspace.scale;
    }
    block.moveBy(dx, dy);
    paintAll();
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
      if (payload.reporters && payload.reporters.length) {
        activeReporters = payload.reporters;
      }
      conditionDefault = payload.condition_default || null;
      if (typeof payload.toolbox_visible === "boolean") {
        toolboxOpen = payload.toolbox_visible;
      }
      if (workspace && payload.blocks && payload.blocks.length) {
        var toolboxText = "<xml>";
        payload.blocks.forEach(function (type) {
          toolboxText += toolboxBlock(type);
        });
        toolboxText += "</xml>";
        workspace.updateToolbox(Blockly.utils.xml.textToDom(toolboxText));
      }
      loadXml(payload.xml || "");
      applyToolbox(toolboxOpen);
      return;
    }
    if (message.kind === "set_toolbox") {
      var visible = !message.payload || message.payload.visible !== false;
      applyToolbox(visible);
      return;
    }
    if (message.kind === "request_program") {
      var requestId = (message.payload && message.payload.request_id) || message.id;
      var compiled = compileWorkspace();
      sendQueued("program", {
        request_id: requestId,
        ops: compiled.ops,
        tick_ops: compiled.tick_ops,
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
    workspace.addChangeListener(function () {
      window.requestAnimationFrame(paintAll);
    });
    var flyout = workspace.getFlyout(true);
    if (flyout && flyout.getWorkspace()) {
      flyout.getWorkspace().addChangeListener(function () {
        window.requestAnimationFrame(function () {
          paintTexts(flyout.getWorkspace());
        });
      });
    }
    paintAll();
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
