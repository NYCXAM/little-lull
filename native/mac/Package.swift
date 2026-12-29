// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "EyeCareHelper",
    platforms: [.macOS(.v14)],
    products: [
        .executable(name: "EyeCareHelper", targets: ["EyeCareHelper"]),
    ],
    targets: [
        .target(
            name: "CapturePolicy",
            path: "Sources/CapturePolicy"
        ),
        .executableTarget(
            name: "EyeCareHelper",
            dependencies: ["CapturePolicy"],
            path: "Sources/EyeCareHelper",
            linkerSettings: [
                .linkedFramework("AppKit"),
                .linkedFramework("CoreAudio"),
                .linkedFramework("CoreGraphics"),
                .linkedFramework("CoreMedia"),
                .linkedFramework("CoreMediaIO"),
                .linkedFramework("CoreVideo"),
                .linkedFramework("Foundation"),
                .linkedFramework("GameController"),
                .linkedFramework("ScreenCaptureKit"),
            ]
        ),
        .testTarget(
            name: "CapturePolicyTests",
            dependencies: ["CapturePolicy"],
            path: "Tests/CapturePolicyTests"
        ),
    ]
)
