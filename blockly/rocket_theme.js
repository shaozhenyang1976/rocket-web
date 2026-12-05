/* Dark Blockly theme that matches the Rocket game chrome.
   Keeps the built-in plain Blockly tooltip; no custom tooltip UI. */
(function () {
  if (typeof Blockly === "undefined" || !Blockly.Theme || !Blockly.Themes) {
    return;
  }

  Blockly.Themes.RocketDark = Blockly.Theme.defineTheme("rocket_dark", {
    base: Blockly.Themes.Classic,
    componentStyles: {
      workspaceBackgroundColour: "#1b2636",
      toolboxBackgroundColour: "#151d2a",
      toolboxForegroundColour: "#d7deea",
      flyoutBackgroundColour: "#151d2a",
      flyoutForegroundColour: "#d7deea",
      flyoutOpacity: 1,
      scrollbarColour: "#8aa0b8",
      scrollbarOpacity: 0.5,
      insertionMarkerColour: "#d7deea",
      insertionMarkerOpacity: 0.35,
      cursorColour: "#e8edf5",
      markerColour: "#f0b429",
    },
  });
})();
