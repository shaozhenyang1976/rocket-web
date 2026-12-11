/* Compiles a Rocket workspace to the instruction list.
   Only top-level event hats run. A stack with no hat is leftover and is
   dropped. scripts/sim/program_compiler.gd is the headless copy of these rules.
   A block is either a Blockly block or a plain {type, fields, inputs, next}. */
(function (root, factory) {
  var api = factory();
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  root.RocketCompile = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  var HATS = {
    rocket_when_launched: "launched",
    rocket_every_tick: "tick",
  };

  function enabled(block) {
    if (!block) {
      return false;
    }
    if (typeof block.isEnabled === "function") {
      return block.isEnabled();
    }
    return block.disabled !== true;
  }

  function field(block, name) {
    if (!block) {
      return "";
    }
    if (typeof block.getFieldValue === "function") {
      var live = block.getFieldValue(name);
      return live == null ? "" : live;
    }
    var fields = block.fields || {};
    return fields[name] == null ? "" : fields[name];
  }

  function inputBlock(block, name) {
    if (!block) {
      return null;
    }
    if (typeof block.getInputTargetBlock === "function") {
      return block.getInputTargetBlock(name);
    }
    var inputs = block.inputs || {};
    return inputs[name] || null;
  }

  function nextBlock(block) {
    if (!block) {
      return null;
    }
    if (typeof block.getNextBlock === "function") {
      return block.getNextBlock();
    }
    return block.next || null;
  }

  function num(text) {
    var value = Number(text);
    return isFinite(value) ? value : 0;
  }

  function conditionFields(block) {
    var sensor = String(field(block, "SENSOR"));
    var value = num(field(block, "VAL"));
    if (sensor === "fuel_percent") {
      sensor = "fuel_fraction";
      value = value / 100;
    }
    return {
      sensor: sensor,
      cmp: String(field(block, "CMP")),
      value: value,
    };
  }

  function compileValue(block) {
    if (!block || !enabled(block)) {
      return 0;
    }
    if (block.type === "rocket_number") {
      return num(field(block, "NUM"));
    }
    if (block.type === "rocket_var") {
      var name = String(field(block, "NAME") || "").trim();
      return { var: name || "value" };
    }
    if (block.type === "rocket_sensor") {
      return { sensor: String(field(block, "SENSOR")) };
    }
    if (block.type === "rocket_math") {
      return {
        op: String(field(block, "OP") || "add"),
        args: [compileValue(inputBlock(block, "A")), compileValue(inputBlock(block, "B"))],
      };
    }
    if (block.type === "rocket_compare") {
      return {
        op: "cmp",
        cmp: String(field(block, "CMP") || "=="),
        args: [compileValue(inputBlock(block, "A")), compileValue(inputBlock(block, "B"))],
      };
    }
    if (block.type === "rocket_neg") {
      return { op: "neg", args: [compileValue(inputBlock(block, "VALUE"))] };
    }
    if (block.type === "rocket_clip") {
      return {
        op: "clip",
        args: [
          compileValue(inputBlock(block, "VALUE")),
          compileValue(inputBlock(block, "LOW")),
          compileValue(inputBlock(block, "HIGH")),
        ],
      };
    }
    if (block.type === "rocket_to_deg") {
      return { op: "to_deg", args: [compileValue(inputBlock(block, "VALUE"))] };
    }
    return 0;
  }

  function compileBlock(block) {
    if (!block) {
      return [];
    }
    if (!enabled(block)) {
      return compileBlock(nextBlock(block));
    }
    var ops = [];
    if (block.type === "rocket_throttle") {
      ops.push({ op: "set_throttle", value: num(field(block, "PCT")) / 100 });
    } else if (block.type === "rocket_throttle_to") {
      ops.push({
        op: "set_throttle",
        value: { op: "percent", args: [compileValue(inputBlock(block, "VALUE"))] },
      });
    } else if (block.type === "rocket_wait") {
      ops.push({ op: "wait", seconds: num(field(block, "SEC")) });
    } else if (block.type === "rocket_wait_until") {
      var wait = conditionFields(block);
      wait.op = "wait_until";
      ops.push(wait);
    } else if (block.type === "rocket_kp") {
      ops.push({ op: "set_kp", value: num(field(block, "GAIN")) });
    } else if (block.type === "rocket_kd") {
      ops.push({ op: "set_kd", value: num(field(block, "GAIN")) });
    } else if (block.type === "rocket_gimbal") {
      ops.push({ op: "set_gimbal_deg", value: compileValue(inputBlock(block, "VALUE")) });
    } else if (block.type === "rocket_target_pitch") {
      ops.push({ op: "set_target_pitch_deg", value: compileValue(inputBlock(block, "VALUE")) });
    } else if (block.type === "rocket_stage") {
      ops.push({ op: "stage" });
    } else if (block.type === "rocket_chute") {
      ops.push({ op: "deploy_parachute" });
    } else if (block.type === "rocket_if") {
      var choice = conditionFields(block);
      choice.op = "if";
      choice.then = compileChain(inputBlock(block, "THEN"));
      choice.else = compileChain(inputBlock(block, "ELSE"));
      ops.push(choice);
    } else if (block.type === "rocket_repeat") {
      ops.push({
        op: "repeat",
        count: num(field(block, "COUNT")),
        body: compileChain(inputBlock(block, "DO")),
      });
    } else if (block.type === "rocket_repeat_until") {
      var loop = conditionFields(block);
      loop.op = "repeat_until";
      loop.body = compileChain(inputBlock(block, "DO"));
      ops.push(loop);
    } else if (block.type === "rocket_set_var") {
      var varName = String(field(block, "NAME") || "").trim();
      ops.push({
        op: "set_var",
        name: varName || "value",
        value: compileValue(inputBlock(block, "VALUE")),
      });
    }
    return ops.concat(compileBlock(nextBlock(block)));
  }

  function compileChain(block) {
    return compileBlock(block);
  }

  function compileTops(tops) {
    var launched = [];
    var tick = [];
    (tops || []).forEach(function (block) {
      if (!enabled(block)) {
        return;
      }
      var hat = HATS[block.type];
      if (!hat) {
        return;
      }
      var body = compileChain(inputBlock(block, "DO"));
      if (hat === "tick") {
        tick = tick.concat(body);
      } else {
        launched = launched.concat(body);
      }
    });
    return { ops: launched, tick_ops: tick };
  }

  return { compileTops: compileTops };
});
