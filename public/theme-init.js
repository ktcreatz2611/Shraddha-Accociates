;(function () {
  var STORAGE_KEY = 'shraddha-theme'
  try {
    var stored = window.localStorage.getItem(STORAGE_KEY)
    var prefersDark =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    var theme = stored === 'dark' || stored === 'light' ? stored : prefersDark ? 'dark' : 'light'
    var root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
  } catch {
    // Ignore restricted storage/matchMedia environments and keep default theme
  }
})()
