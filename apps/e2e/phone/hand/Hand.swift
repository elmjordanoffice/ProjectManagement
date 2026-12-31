import XCTest

/// The finger and the reader's eye of a walk through the app in Apple's simulator (../iphone.ts). It takes the wishes one after the
/// other from the folder that HAND names, wish-1.json, wish-2.json and so on, and lays its answer beside each: answer-1.json.
final class Hand: XCTestCase {
  private struct Wish: Decodable {
    let does: String
    let x: Double?
    let y: Double?
    let to: Double?
    let words: String?
  }

  /// What the test runner would have failed for. The walk decides what that means.
  private var wrong: [String] = []
  override func record(_ issue: XCTIssue) {
    wrong.append(issue.compactDescription)
  }

  @MainActor
  func testWork() throws {
    let folder = URL(fileURLWithPath: try XCTUnwrap(ProcessInfo.processInfo.environment["HAND"]))
    let app = XCUIApplication(bundleIdentifier: "app.almodeer")
    for number in 1... {
      let asked = folder.appendingPathComponent("wish-\(number).json")
      while !FileManager.default.fileExists(atPath: asked.path) {
        RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.03))
      }
      let wish = try JSONDecoder().decode(Wish.self, from: Data(contentsOf: asked))
      if wish.does == "end" { return }
      wrong = []
      var gives: Any = NSNull()
      do {
        gives = try carryOut(wish, in: app)
      } catch {
        wrong.append("\(error)")
      }
      let answer = try JSONSerialization.data(withJSONObject: ["gives": gives, "wrong": wrong])
      try answer.write(to: folder.appendingPathComponent("answer-\(number).json"), options: .atomic)
    }
  }

  @MainActor
  private func carryOut(_ wish: Wish, in app: XCUIApplication) throws -> Any {
    func at(_ x: Double, _ y: Double) -> XCUICoordinate {
      app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y))
    }
    let x = wish.x ?? 0
    let y = wish.y ?? 0
    switch wish.does {
    case "look":
      let page = try app.snapshot()
      return ["height": page.frame.height, "things": things(of: page, on: page.frame)]
    case "tap":
      at(x, y).tap()
    case "draw":
      // It rests at the end, so that the page stops where the finger does.
      at(x, y).press(forDuration: 0.05, thenDragTo: at(x, wish.to ?? y), withVelocity: .default, thenHoldForDuration: 0.1)
    case "type":
      app.typeText(wish.words ?? "")
    case "open":
      app.open(try XCTUnwrap(URL(string: wish.words ?? "")))
    case "kept":
      // The clock's own place, and what this program, which is on the same phone, has to leave free at its head.
      let clock = XCUIApplication(bundleIdentifier: "com.apple.springboard").statusBars.firstMatch
      let own = UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.windows.first?.safeAreaInsets.top }.max() ?? 0
      let keys = app.keyboards.firstMatch
      return ["head": max(clock.exists ? clock.frame.maxY : 0, own), "keys": keys.exists ? keys.frame.minY as Any : NSNull()]
    case "front":
      return app.state == .runningForeground
    default:
      wrong.append("The hand doesn't know how to “\(wish.does)”.")
    }
    return NSNull()
  }

  /// All that has words and whose middle is on the screen, in the order of the page.
  @MainActor
  private func things(of part: any XCUIElementSnapshot, on screen: CGRect) -> [[String: Any]] {
    var all: [[String: Any]] = []
    let seen = part.frame.intersection(screen)
    let value = part.value as? String ?? ""
    if part.elementType != .application, !(part.label.isEmpty && value.isEmpty), !seen.isNull, seen.width > 1, seen.height > 1, screen.contains(CGPoint(x: part.frame.midX, y: part.frame.midY)) {
      all.append(["label": part.label, "value": value, "kind": kind(of: part), "x": seen.midX, "y": seen.midY, "top": seen.minY, "foot": seen.maxY])
    }
    for child in part.children {
      all += things(of: child, on: screen)
    }
    return all
  }

  @MainActor
  private func kind(of part: any XCUIElementSnapshot) -> String {
    switch part.elementType {
    case .textField, .textView, .secureTextField, .searchField: return "field"
    case .button: return "button"
    case .staticText: return "words"
    case .link: return "link"
    case .image: return "picture"
    case .switch: return "switch"
    case .key: return "key"
    default: return "other"
    }
  }
}
