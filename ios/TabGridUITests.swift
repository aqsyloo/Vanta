import XCTest

final class TabGridUITests: XCTestCase {
    func testCardGestures() {
        continueAfterFailure = false
        let browser = XCUIApplication()
        browser.launchArguments = ["-AppleLanguages", "(en)", "-ru", "NO"]
        browser.launch()
        let overview = browser.buttons["tabOverview"]
        XCTAssertTrue(overview.waitForExistence(timeout: 30))
        let add = browser.buttons["newTab"]
        add.tap()
        add.tap()
        overview.tap()
        let cards = browser.buttons.matching(identifier: "tabCard")
        XCTAssertTrue(cards.firstMatch.waitForExistence(timeout: 10))
        XCTAssertEqual(cards.count, 3)
        let first = cards.element(boundBy: 0)
        first.coordinate(withNormalizedOffset: CGVector(dx: 0.4, dy: 0.5))
            .press(forDuration: 0.1, thenDragTo: first.coordinate(withNormalizedOffset: CGVector(dx: 0.57, dy: 0.5)))
        XCTAssertEqual(cards.count, 3)
        first.swipeRight()
        XCTAssertTrue(browser.buttons["2 tabs"].waitForExistence(timeout: 8))
        XCTAssertEqual(cards.count, 2)
        cards.element(boundBy: 1).swipeLeft()
        XCTAssertTrue(browser.buttons["1 tab"].waitForExistence(timeout: 8))
        XCTAssertEqual(cards.count, 1)
        cards.firstMatch.tap()
        XCTAssertTrue(overview.waitForExistence(timeout: 8))
        XCTAssertEqual(overview.value as? String, "1")
    }
}
