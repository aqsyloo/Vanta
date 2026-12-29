import XCTest

final class TabGridUITests: XCTestCase {
    func testGlideInboxDismissesWithoutNavigation() {
        continueAfterFailure=false
        let browser=XCUIApplication()
        browser.launchArguments=["-AppleLanguages","(en)","-ru","NO","-VantaInboxQA","YES"]
        browser.launch()
        let item=browser.buttons.matching(identifier:"glideInboxItem")
        XCTAssertTrue(item.firstMatch.waitForExistence(timeout:30),browser.debugDescription)
        XCTAssertEqual(item.count,2)
        let usable = XCTNSPredicateExpectation(predicate:NSPredicate {_,_ in item.firstMatch.isHittable },object:nil)
        XCTAssertEqual(XCTWaiter.wait(for:[usable],timeout:20),.completed,browser.debugDescription)
        let inbox = XCTAttachment(screenshot:XCUIScreen.main.screenshot())
        inbox.name="GlideInbox"
        inbox.lifetime = .keepAlways
        add(inbox)
        browser.buttons["closeLink"].tap()
        let overview=browser.buttons["tabOverview"]
        XCTAssertTrue(overview.waitForExistence(timeout:10))
        let check=XCTNSPredicateExpectation(predicate:NSPredicate {_,_ in
            !item.firstMatch.exists && overview.isHittable
        },object:nil)
        XCTAssertEqual(XCTWaiter.wait(for:[check],timeout:12),.completed,browser.debugDescription)
        XCTAssertEqual(overview.value as? String,"1")
    }
    func testSavePhotoFromLongPress() {
        continueAfterFailure=false
        let browser=XCUIApplication()
        browser.launchArguments=["-AppleLanguages","(en)","-ru","NO","-VantaImageQA","YES"]
        browser.launch()
        let web=browser.webViews.firstMatch
        XCTAssertTrue(web.waitForExistence(timeout:35))
        let image=web.images.firstMatch
        XCTAssertTrue(image.waitForExistence(timeout:20))
        // Wait for WebKit to paint before starting the gesture on a cold simulator.
        sleep(3)
        let save=browser.descendants(matching:.any).matching(NSPredicate(format:"label CONTAINS[c] 'Save' OR label CONTAINS[c] 'Add to Photos'")).firstMatch
        for duration in [2.4, 3.5] {
            image.press(forDuration:duration)
            if save.waitForExistence(timeout:10) { break }
            print(browser.debugDescription)
        }
        let menu=XCTAttachment(screenshot:XCUIScreen.main.screenshot())
        menu.name="PhotoMenu"
        menu.lifetime = .keepAlways
        add(menu)
        XCTAssertTrue(save.exists,browser.debugDescription)
        save.tap()
        let system=XCUIApplication(bundleIdentifier:"com.apple.springboard")
        let allow=system.alerts.buttons.matching(NSPredicate(format:"label BEGINSWITH 'Allow'")).firstMatch
        if allow.waitForExistence(timeout:4) {allow.tap()}
        let saved=browser.staticTexts["Image saved"]
        if saved.waitForExistence(timeout:12) {
            print("PhotoKit confirmed the save")
            browser.buttons["OK"].firstMatch.tap()
        }
        XCTAssertFalse(browser.alerts.firstMatch.exists,browser.debugDescription)
        XCTAssertEqual(browser.state,.runningForeground)
        XCTAssertTrue(browser.buttons["tabOverview"].waitForExistence(timeout:10))
    }

    func testMirageDraftAndCardPull() {
        continueAfterFailure = false
        let app = XCUIApplication()
        app.launchArguments = ["-AppleLanguages", "(en)", "-ru", "NO"]
        app.launch()
        let field = app.textFields["addressField"]
        XCTAssertTrue(field.waitForExistence(timeout: 30))
        field.tap()
        field.typeText("mirage")
        let typed = XCTNSPredicateExpectation(predicate:NSPredicate(format:"value == %@", "mirage"),object:field)
        XCTAssertEqual(XCTWaiter.wait(for:[typed],timeout:25),.completed,app.debugDescription)
        app.buttons["tabOverview"].tap()
        let card = app.buttons.matching(identifier: "tabCard").firstMatch
        XCTAssertTrue(card.waitForExistence(timeout: 12))
        app.buttons["gridNewTab"].tap()
        XCTAssertTrue(field.waitForExistence(timeout: 10))
        XCTAssertNotEqual(field.value as? String, "mirage")
        app.buttons["tabOverview"].tap()
        XCTAssertTrue(card.waitForExistence(timeout: 10))
        let start = card.coordinate(withNormalizedOffset: CGVector(dx: 0.48, dy: 0.075))
        start.press(forDuration: 0.08, thenDragTo: start.withOffset(CGVector(dx: 0, dy: 142)))
        let selected = XCTNSPredicateExpectation(predicate:NSPredicate {_,_ in
            !card.exists && field.exists && field.isHittable
        },object:nil)
        XCTAssertEqual(XCTWaiter.wait(for:[selected],timeout:12),.completed,app.debugDescription)
        field.tap()
        let restored = XCTNSPredicateExpectation(predicate: NSPredicate(format:"value == %@", "mirage"), object:field)
        // A single accessibility query can take over five seconds on a hosted simulator.
        XCTAssertEqual(XCTWaiter.wait(for:[restored],timeout:25),.completed,app.debugDescription)
        app.buttons["cancelAddress"].tap()
        XCTAssertNotEqual(field.value as? String, "mirage")
    }

    func testRelayTrailsEntryAndReturn() {
        continueAfterFailure=false
        let browser=XCUIApplication()
        browser.launchArguments=["-AppleLanguages","(en)","-ru","NO"]
        browser.launch()
        let overview=browser.buttons["tabOverview"]
        XCTAssertTrue(overview.waitForExistence(timeout:30))
        overview.tap()
        let open=browser.buttons["openTrails"]
        XCTAssertTrue(open.waitForExistence(timeout:12),browser.debugDescription)
        open.tap()
        let close=browser.buttons["closeTrails"]
        XCTAssertTrue(close.waitForExistence(timeout:12),browser.debugDescription)
        close.tap()
        let returned=XCTNSPredicateExpectation(predicate:NSPredicate {_,_ in
            !close.exists && open.exists && open.isHittable
        },object:nil)
        XCTAssertEqual(XCTWaiter.wait(for:[returned],timeout:12),.completed,browser.debugDescription)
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
        // Wait for the flight to finish, not just for the live page behind
        // the grid to have appeared in the accessibility tree.
        let completed = XCTNSPredicateExpectation(predicate:NSPredicate {_,_ in
            !cards.firstMatch.exists && overview.exists && overview.isHittable
        },object:nil)
        XCTAssertEqual(XCTWaiter.wait(for:[completed],timeout:10),.completed,browser.debugDescription)
        XCTAssertEqual(overview.value as? String, "1")
        XCTAssertTrue(overview.isHittable)
        XCTAssertFalse(cards.firstMatch.exists)
        overview.tap()
        XCTAssertTrue(cards.firstMatch.waitForExistence(timeout:15))
        cards.firstMatch.tap()
        XCTAssertTrue(overview.waitForExistence(timeout:15))
    }
}
