import ExpoModulesCore
import ExpoUI
import SwiftUI
import UIKit

public class RecordSheetModule: Module {
  public func definition() -> ModuleDefinition {
    Name("RecordSheet")

    OnCreate {
      ViewModifierRegistry.register("recordSheetPresentation") { params, appContext, _ in
        try RecordSheetPresentationModifier(from: params, appContext: appContext)
      }
    }

    OnDestroy {
      ViewModifierRegistry.unregister("recordSheetPresentation")
    }
  }
}

private struct RecordSheetPresentationModifier: ViewModifier, Record {
  @Field var tintOpacity: Double = 0

  func body(content: Content) -> some View {
    content
      .presentationContentInteraction(.scrolls)
      .background {
        SheetControllerReader(tintOpacity: tintOpacity)
          .ignoresSafeArea(.container, edges: .bottom)
          .allowsHitTesting(false)
          .accessibilityHidden(true)
      }
  }
}

private struct SheetControllerReader: UIViewControllerRepresentable {
  let tintOpacity: Double

  func makeUIViewController(context: Context) -> SheetControllerReaderViewController {
    SheetControllerReaderViewController()
  }

  func updateUIViewController(_ controller: SheetControllerReaderViewController, context: Context) {
    controller.view.backgroundColor = UIColor.black.withAlphaComponent(tintOpacity)
    controller.configureSheet()
  }
}

private final class SheetControllerReaderViewController: UIViewController {
  private var mediumBackgroundEffect: UIVisualEffect?

  override func loadView() {
    let view = UIView()
    view.backgroundColor = .clear
    view.isOpaque = false
    view.isUserInteractionEnabled = false
    self.view = view
  }

  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    configureSheet()
  }

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    configureSheet()
  }

  func configureSheet() {
    var controller = parent
    while let current = controller {
      if let sheet = current.presentationController as? UISheetPresentationController {
        // Use a frosted system material at half height for contrast over the map and list.
        // UIKit retains the system's standard full-height background.
        if #available(iOS 26.1, *) {
          if mediumBackgroundEffect == nil {
            mediumBackgroundEffect = UIBlurEffect(style: .systemUltraThinMaterialDark)
          }
          if let medium = sheet.detents.first(where: { $0.identifier == .medium }),
             medium.backgroundEffect !== mediumBackgroundEffect {
            medium.backgroundEffect = mediumBackgroundEffect
            sheet.invalidateDetents()
          }
        }

        // Keep content scrolling independent of the sheet's grabber and detents.
        if sheet.prefersScrollingExpandsWhenScrolledToEdge {
          sheet.prefersScrollingExpandsWhenScrolledToEdge = false
        }
        return
      }
      controller = current.parent
    }
  }
}
