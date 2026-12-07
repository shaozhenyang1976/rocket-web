/* Dark Blockly theme for Rocket.
   Hats, statements, and values keep their hue families and use vivid fills
   so they read like classic Scratch against the dark game chrome.
   rocket_blocks.js picks dark or white label ink from each fill. */
(function () {
  if (typeof Blockly === "undefined" || !Blockly.Theme || !Blockly.Themes) {
    return;
  }
  if (Blockly.utils && Blockly.utils.colour && Blockly.utils.colour.setHsvSaturation) {
    Blockly.utils.colour.setHsvSaturation(0.85);
    Blockly.utils.colour.setHsvValue(0.95);
  }

  // Same families as the hue numbers on the block definitions.
  window.RocketColours = {
    48: "#FFC107",
    40: "#FF9800",
    210: "#2979FF",
    260: "#7C4DFF",
    20: "#FF6D00",
    345: "#FF4081",
    140: "#00C853",
    120: "#64DD17",
    330: "#E040FB",
    230: "#00B0FF",
    190: "#00B8D4",
  };

  function primary(hex) {
    return { colourPrimary: hex };
  }

  Blockly.Themes.RocketDark = Blockly.Theme.defineTheme("rocket_dark", {
    base: Blockly.Themes.Classic,
    blockStyles: {
      rocket_hat: primary("#FFC107"),
      rocket_throttle: primary("#FF9800"),
      rocket_wait: primary("#2979FF"),
      rocket_wait_until: primary("#7C4DFF"),
      rocket_stage: primary("#FF6D00"),
      rocket_chute: primary("#FF4081"),
      rocket_logic: primary("#00C853"),
      rocket_repeat: primary("#64DD17"),
      rocket_var: primary("#E040FB"),
      rocket_value: primary("#00B0FF"),
      rocket_sensor: primary("#00B8D4"),
    },
    componentStyles: {
      workspaceBackgroundColour: "#1b2636",
      toolboxBackgroundColour: "#121a28",
      toolboxForegroundColour: "#f7fbff",
      flyoutBackgroundColour: "#243656",
      flyoutForegroundColour: "#f7fbff",
      flyoutOpacity: 1,
      scrollbarColour: "#d5e4f5",
      scrollbarOpacity: 0.75,
      insertionMarkerColour: "#ffe082",
      insertionMarkerOpacity: 0.6,
      cursorColour: "#fff8e1",
      markerColour: "#ffc107",
    },
  });
})();
