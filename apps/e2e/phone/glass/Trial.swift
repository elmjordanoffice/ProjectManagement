import UIKit

/// Apple's own glass over the grounds that our pages have, as wide and as high as a phone's tab bar with Deputy's round beside it,
/// for ../glass.ts to read the colours off a picture. What stands where, and what is laid in the glass, comes as the one argument.
@main
final class Trial: UIResponder, UIApplicationDelegate {
  struct Asked: Decodable {
    struct Row: Decodable {
      let colour: [CGFloat]
      let words: [CGFloat]?
    }
    struct Laid: Decodable {
      let colour: [CGFloat]
      /// Whether the system mixes it into its glass itself. Otherwise it is a view of ours in it.
      let tints: Bool
      /// How far it stands from the pane's edge, how far it goes on beyond that, and how softly it ends there.
      let inset: CGFloat
      let spread: CGFloat
      let blur: CGFloat
    }
    let dark: Bool
    let rows: [Row]
    /// Where the first ground begins, under the phone's own clock, and how high each is.
    let from: CGFloat
    let high: CGFloat
    let laid: Laid?
  }

  var window: UIWindow?

  func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    guard let words = CommandLine.arguments.dropFirst().first, let asked = try? JSONDecoder().decode(Asked.self, from: Data(words.utf8)) else { return false }
    let window = UIWindow(frame: UIScreen.main.bounds)
    let page = UIViewController()
    window.rootViewController = page
    window.overrideUserInterfaceStyle = asked.dark ? .dark : .light
    window.makeKeyAndVisible()
    self.window = window
    for (at, row) in asked.rows.enumerated() {
      let ground = UIView(frame: CGRect(x: 0, y: asked.from + CGFloat(at) * asked.high, width: window.bounds.width, height: asked.high))
      ground.backgroundColor = colour(row.colour)
      page.view.addSubview(ground)
      if let ink = row.words {
        let text = UILabel(frame: ground.bounds.insetBy(dx: 16, dy: 4))
        text.numberOfLines = 0
        text.font = .systemFont(ofSize: 16, weight: .semibold)
        text.textColor = colour(ink)
        text.text = String(repeating: "Set up development and test environments, due 21 February. ", count: 6)
        ground.addSubview(text)
      }
    }
    for at in asked.rows.indices {
      let top = asked.from + CGFloat(at) * asked.high + (asked.high - 64) / 2
      for frame in [CGRect(x: 16, y: top, width: 298, height: 64), CGRect(x: 322, y: top, width: 64, height: 64)] {
        page.view.addSubview(pane(frame, dark: asked.dark, laid: asked.laid))
      }
    }
    return true
  }

  private func pane(_ frame: CGRect, dark: Bool, laid: Asked.Laid?) -> UIView {
    let pane = UIVisualEffectView(frame: frame)
    let glass = UIGlassEffect(style: .regular)
    if let laid, laid.tints { glass.tintColor = colour(laid.colour) }
    // As expo-glass-effect tells it which look to have.
    pane.overrideUserInterfaceStyle = dark ? .dark : .light
    pane.effect = glass
    pane.cornerConfiguration = .capsule()
    if let laid, !laid.tints { pane.contentView.addSubview(Laid(frame: pane.bounds, laid, colour(laid.colour))) }
    return pane
  }

  private func colour(_ of: [CGFloat]) -> UIColor {
    UIColor(red: of[0] / 255, green: of[1] / 255, blue: of[2] / 255, alpha: of.count > 3 ? of[3] : 1)
  }
}

/// A ground of ours, and round it its own colour going out, as React Native draws a `boxShadow`: only outside of what casts it.
final class Laid: UIView {
  private let laid: Trial.Asked.Laid
  private let colour: UIColor

  init(frame: CGRect, _ laid: Trial.Asked.Laid, _ colour: UIColor) {
    self.laid = laid
    self.colour = colour
    super.init(frame: frame)
    isOpaque = false
  }

  required init?(coder: NSCoder) { nil }

  override func draw(_ rect: CGRect) {
    guard let pen = UIGraphicsGetCurrentContext() else { return }
    let inner = bounds.insetBy(dx: laid.inset, dy: laid.inset)
    let shape = UIBezierPath(roundedRect: inner, cornerRadius: inner.height / 2)
    colour.setFill()
    shape.fill()
    if laid.blur == 0 { return }
    pen.saveGState()
    let outside = UIBezierPath(rect: bounds)
    outside.append(shape)
    outside.usesEvenOddFillRule = true
    outside.addClip()
    // What casts it stands far beside the view, so that only the shadow is seen.
    let away = bounds.width * 2
    let wide = inner.insetBy(dx: -laid.spread, dy: -laid.spread).offsetBy(dx: away, dy: 0)
    pen.setShadow(offset: CGSize(width: -away, height: 0), blur: laid.blur, color: colour.cgColor)
    UIColor.black.setFill()
    UIBezierPath(roundedRect: wide, cornerRadius: wide.height / 2).fill()
    pen.restoreGState()
  }
}
