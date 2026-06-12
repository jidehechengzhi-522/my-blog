(function() {
  "use strict";
  var nav = document.getElementById("nav");
  var navToggle = document.getElementById("navToggle");
  var mobileMenu = document.getElementById("mobileMenu");
  var navLinks = document.querySelectorAll(".nav-link");
  var mobileLinks = document.querySelectorAll(".mobile-link");

  function onScroll() {
    nav.classList.toggle("scrolled", window.scrollY > 40);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  function toggleMenu() {
    var open = mobileMenu.classList.toggle("open");
    var icon = navToggle.querySelector("i");
    if (icon) {
      icon.setAttribute("data-lucide", open ? "x" : "menu");
      if (window.lucide) lucide.createIcons();
    }
  }
  navToggle.addEventListener("click", toggleMenu);

  mobileLinks.forEach(function(link) {
    link.addEventListener("click", function() {
      mobileMenu.classList.remove("open");
      var icon = navToggle.querySelector("i");
      if (icon) {
        icon.setAttribute("data-lucide", "menu");
        if (window.lucide) lucide.createIcons();
      }
    });
  });

  var sections = [];
  navLinks.forEach(function(link) {
    var href = link.getAttribute("href");
    if (href && href.startsWith("#")) {
      var el = document.querySelector(href);
      if (el) sections.push({ el: el, link: link });
    }
  });

  function updateActive() {
    var scrollY = window.scrollY + 120;
    var active = null;
    sections.forEach(function(s) {
      if (s.el.offsetTop <= scrollY) active = s.link;
    });
    navLinks.forEach(function(l) { l.classList.remove("active"); });
    if (active) active.classList.add("active");
  }
  window.addEventListener("scroll", updateActive, { passive: true });

  document.querySelectorAll('a[href^="#"]').forEach(function(anchor) {
    anchor.addEventListener("click", function(e) {
      e.preventDefault();
      var target = document.querySelector(this.getAttribute("href"));
      if (target) target.scrollIntoView({ behavior: "smooth" });
    });
  });
})();
