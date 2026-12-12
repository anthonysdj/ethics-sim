/* Legend and on/off switch for the sir/mam highlights. */
(function () {
  var off = localStorage.getItem("psl-sirmam") === "off";
  var bar = document.createElement("div"); bar.className = "smbar";
  function draw() {
    document.body.classList.toggle("sm-off", off);
    bar.innerHTML = '<span><i style="background:#2563eb"></i>sir (Google Doc)</span><span><i style="background:#db2777"></i>mam (Google Sheet)</span><span><i style="background:#059669"></i>Princess</span><button type="button">' + (off ? "Show highlights" : "Hide highlights") + "</button>";
    bar.querySelector("button").onclick = function () { off = !off; try { localStorage.setItem("psl-sirmam", off ? "off" : "on"); } catch (e) {} draw(); };
  }
  document.body.appendChild(bar); draw();
})();
