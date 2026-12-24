import XCTest

final class TabGridUITests: XCTestCase {
    func testSavePhotoFromLongPress() {
        continueAfterFailure=false
        let browser=XCUIApplication()
        browser.launchArguments=["-AppleLanguages","(en)","-ru","NO","-VantaImageQA","YES"]
        browser.launch()
        let web=browser.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout:35))
        let image=web.images.firstMatch
        XCTAssertTrue(image.waitForExistence(timeout:20))
        image.coordinate(withNormalizedOffset:CGVector(dx:0.5,dy:0.43)).press(forDuration:1.6)
        let save=browser.buttons.matching(NSPredicate(format:"label CONTAINS[c] 'Save' OR label CONTAINS[c] 'Add to Photos'")).firstMatch
        XCTAssertTrue(save.waitForExistence(timeout:15),browser.debugDescription)
        save.tap()
        sleep(4)
        XCTAssertEqual(browser.state,.runningForeground)
        XCTAssertTrue(browser.buttons["tabOverview"].waitForExistence(timeout:10))
    }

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
        func waitForCards(_ count:Int) {
            let check=NSPredicate { _,_ in cards.count==count }
            let condition=XCTNSPredicateExpectation(predicate:check,object:nil)
            XCTAssertEqual(XCTWaiter.wait(for:[condition],timeout:10),.completed)
        }
        first.swipeRight()
        waitForCards(2)
        XCTAssertEqual(cards.count, 2)
        cards.element(boundBy: 1).swipeLeft()
        waitForCards(1)
        XCTAssertEqual(cards.count, 1)
        cards.firstMatch.tap()
        XCTAssertTrue(overview.waitForExistence(timeout: 8))
        XCTAssertEqual(overview.value as? String, "1")
    }
}
