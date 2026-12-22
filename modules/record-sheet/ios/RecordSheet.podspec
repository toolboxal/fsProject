Pod::Spec.new do |s|
  s.name = 'RecordSheet'
  s.version = '1.0.0'
  s.summary = 'Native presentation behavior for record details sheets'
  s.description = s.summary
  s.license = { :type => 'MIT' }
  s.author = 'FsPal'
  s.homepage = 'https://expo.dev'
  s.source = { :git => '' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.dependency 'ExpoUI'
  s.source_files = '**/*.swift'
end
