// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "EyeCareHelper",
    platforms: [
        .macOS(.v14)
    ],
    products: [
        .executable(name: "EyeCareHelper", targets: ["EyeCareHelper"])
    ],
    targets: [
        .executableTarget(
            name: "EyeCareHelper",
            linkerSettings: [
                .linkedFramework("AppKit"),
                .linkedFramework("CoreGraphics"),
                .linkedFramework("ScreenCaptureKit"),
                .linkedFramework("GameController"),
                .linkedFramework("IOKit"),
                .linkedFramework("CoreMedia"),
                .linkedFramework("CoreVideo"),
            ]
        )
    ]
)
