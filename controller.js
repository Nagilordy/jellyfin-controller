function check() {
  const pad = navigator.getGamepads()[0];
  if (pad) {
    pad.buttons.forEach(function (button, number) {
      if (button.pressed) {
        console.log('Button ' + number);
      }
    });
  }
  requestAnimationFrame(check);
}
check();