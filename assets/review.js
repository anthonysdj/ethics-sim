/* Review bar: legend for the sir (blue) and mam (pink) highlights, with an on/off switch that is remembered. */
(function () {
  var off = localStorage.getItem("ilaw-review") === "off";
  var bar = document.createElement("div"); bar.className = "reviewbar";
  function paint() {
    document.body.classList.toggle("review-off", off);
    bar.innerHTML = '<span><i style="background:var(--sir)"></i>sir (Google Doc)</span><span><i style="background:var(--mam)"></i>mam (Google Sheet)</span><span><i style="background:var(--pr)"></i>Princess</span><span><i style="background:var(--new)"></i>new (not in madam&rsquo;s)</span><button type="button">' + (off ? "Show highlights" : "Hide highlights") + "</button>";
    bar.querySelector("button").onclick = function () { off = !off; localStorage.setItem("ilaw-review", off ? "off" : "on"); paint(); };
  }
  document.body.appendChild(bar); paint();
})();
