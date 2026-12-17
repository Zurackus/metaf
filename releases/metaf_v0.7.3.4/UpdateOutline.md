# Standalone `metaf` update outline

Prepared 2026-12-17 from the checked-in 0.8.0.0 source, the 0.7.3.4 release,
and the packaged 0.8.0.0 release. This is an implementation plan, not a
statement that the replacement binary has already been built.

## Recommendation

Target .NET 10 LTS and publish with .NET Native AOT for each operating system
and CPU architecture. Native AOT is the best fit for the requested delivery
because it produces a self-contained native executable that runs without an
installed .NET runtime and still preserves the existing C# converter.

Publish these targets:

- `win-x64` as the primary Windows 11 and supported Windows 10 target.
- `win-arm64` for Arm64 Windows devices.
- `linux-x64` as the primary Ubuntu target.
- `linux-arm64` for Arm64 Ubuntu devices.
- `win-x86` only if there is a confirmed need for 32-bit Windows. Avoid
  maintaining it solely as a precaution.

Build the Windows and Linux outputs on their respective operating systems.
For the broadest Ubuntu coverage, build the Linux binary on Ubuntu 26.04 LTS;
a Native AOT binary built on an older compatible Ubuntu can run on that version
and newer versions. The current Ubuntu release is 26.10, while 26.04 is the
current LTS release.

Native AOT does not turn the application into only a Win32 or libc program.
It embeds a trimmed native form of the required .NET runtime in the executable.
The user's machine does not need a .NET installation, but the executable still
uses the operating system's standard native libraries. If "standalone" means
that no .NET-derived code may be embedded either, a C or C++ rewrite is
required; that is a separate, substantially larger project and is not the
recommended first implementation.

## Current capability inventory

### Conversion

`metaf` is a console converter for three related formats:

- `.met` to human-editable `.af`.
- `.af` to `.met`.
- `.nav` to `.af` and nav-only `.af` back to `.nav`.

The format is identified from file content rather than the extension:

- A `.met` signature selects VirindiTank meta import.
- A `uTank2 NAV 1.2` signature selects nav import.
- Other input is parsed as `.af`.

The model code implements:

- States, rules, nested `All`/`Any` conditions, and nested `DoAll` actions.
- The condition and action types declared in
  `project/Core/Enums.cs`.
- Circular, linear, once, and follow navroutes.
- Point, portal, recall, pause, chat, vendor, NPC-talk, checkpoint, jump, and
  follow nav node types.
- Embedded nav reuse and affine-coordinate transforms.
- The special `CreateView` XML framing required by VirindiTank.
- External XML-file references in `CreateView`.
- Blank lines and `~~` comments in `.af`.
- Invariant numeric parsing and formatting.

### Command-line behavior

The current program supports:

```text
metaf InputFileName [OutputFileName|OutputDirectoryName]
metaf -version
metaf -new
metaf -newnav
metaf -help
```

Additional behavior:

- One input argument chooses a collision-free output name.
- A second file argument writes or overwrites that exact path.
- A second directory argument writes an extension-correct file into it.
- Dropping one file on `metaf.exe` performs a conversion.
- `_OverwriteDest.bat` can process a collection of files and overwrite
  configured destination files.
- `-help` writes `metafREADME.af` and `metafReference.af`.
- `-new` and `-newnav` write AF templates.

### Current deployment

The two packaged releases are framework-dependent:

| Artifact | Current target | Runtime requirement |
| --- | --- | --- |
| `metaf_v0.7.3.4.zip` | `net5.0` | Microsoft.NETCore.App 5.0 installed |
| `metaf_v0.8.0.0 (.NET 9.0 SDK build).zip` | `net9.0` | Microsoft.NETCore.App 9.0 installed |

The checked-in source also targets `net9.0`. Both packaged builds require
`metaf.exe`, `metaf.dll`, and `metaf.runtimeconfig.json` to remain together.
The checked source has no NuGet package, P/Invoke, network, database, or other
third-party runtime dependency. It primarily uses base-class-library file,
text, collection, culture, and regular-expression APIs.

.NET 5 and .NET 9 are no longer supported. The replacement should not preserve
either as a runtime requirement.

### Review validation

The packaged 0.7.3.4 executable was run against
`BloodstoneExcavationPublicLS.met`. It produced an AF file and converted that
file back to `.met`; a line-by-line comparison with the original found no
differences for this fixture.

A full source build was not possible in the current environment because only
the .NET 5 runtime is installed and no .NET SDK is available. Build and AOT
validation must therefore be performed in the planned .NET 10 build
environments.

## Known implementation gaps before standalone publication

1. **Default output placement is dependent on process working directory.**
   `Program.GetOutputFileName` constructs a basename without the input
   directory. Replace this with a path derived from the input file's full path.

2. **Second-argument directory creation is Windows-specific.**
   `Program.cs` searches only for `\` when it needs to create a parent
   directory. Use `Path.GetDirectoryName` and `Directory.CreateDirectory`.

3. **Multiple dropped files are unsafe.**
   The current code treats argument two as the output path. Reject more than
   two input arguments instead of silently overwriting a file.

4. **Errors are not automation-safe.**
   Several exits return success-like process status, while conversion
   exceptions print a message and wait for Enter. Return meaningful nonzero
   exit codes and never block for input when no interactive terminal exists.

5. **Output bytes are not explicitly defined across platforms.**
   `StreamReader` and `StreamWriter` defaults and platform line endings can
   vary by runtime and operating system. Preserve the UTF-8 choice, BOM policy,
   and required `.met`/`.nav` newline convention explicitly.

6. **There is no automated converter test corpus.**
   Add fixtures that cover every implemented condition, action, and nav node,
   plus `CreateView`, embedded nav transforms, comments, malformed input, and
   file/path edge cases.

7. **The CLI and converter are coupled in `Program.cs`.**
   Extract argument parsing, output-path calculation, and conversion into
   testable methods. Keep the UI and fatal-error behavior separate from the
   format conversion.

8. **The README describes the executable as an SDK-dependent build.**
   Update it for the standalone archive, per-platform binaries, supported
   operating systems, and the new exit-code behavior.

## Implementation phases

### Phase 1: Protect conversion behavior

1. Create baseline fixtures from representative `.met`, `.nav`, and `.af`
   files, including the provided Bloodstone fixture.
2. Record both expected converted output and round-trip behavior.
3. Add an integration test that invokes the application exactly as a user
   would:
   - one input with automatic output;
   - explicit output file;
   - explicit output directory;
   - all four utility commands; and
   - invalid input and path failures.
4. Preserve the existing VirindiTank-specific data handling, especially the
   `CreateView` newline quirk and nav transformations.

Acceptance criterion: the existing 0.8.0.0 behavior is represented by tests
before any CLI or packaging refactor.

### Phase 2: Make the CLI portable and automation-safe

1. Add a `Run(string[] args)`-style entry point that returns an integer.
2. Introduce named result codes, for example:
   - `0`: success;
   - `2`: command-line usage error;
   - `3`: missing or inaccessible input;
   - `4`: parse/format error; and
   - `5`: output/write error.
3. Use `Path.GetFullPath`, `Path.GetDirectoryName`, `Path.GetFileNameWithoutExtension`,
   and `Path.Combine` for path handling.
4. Put automatic output beside the input file unless a destination is
   explicitly supplied.
5. Reject more than two conversion arguments and explain that one file must
   be dropped at a time.
6. Remove the unconditional `Console.ReadLine`.
7. Write errors to standard error and status text to standard output.
8. Define and enforce UTF-8 without a BOM and the expected newline sequence
   for generated VTank files.
9. Keep the one-file drag-and-drop behavior unchanged otherwise.

Acceptance criterion: the same CLI tests pass on Windows and Ubuntu with
space-containing and nested paths.

### Phase 3: Move the project to a supported target

1. Change `TargetFramework` from `net9.0` to `net10.0`.
2. Enable Native AOT only for publish profiles so normal editor builds remain
   easy:
   - `<PublishAot>true</PublishAot>`;
   - `<InvariantGlobalization>true</InvariantGlobalization>`;
   - size optimization and symbol stripping for release artifacts.
3. Enable AOT and trimming analyzers. Treat warning IDs that indicate lost
   runtime behavior as release blockers rather than suppressing them.
4. Remove only code patterns identified by those warnings. A first code scan
   found no reflection emit, dynamic assembly loading, serialization, COM, or
   P/Invoke use that would normally block this application.
5. Test compiled regular expressions in the AOT output. If publish or startup
   performance is insufficient, convert the static patterns to
   source-generated regular expressions in a later focused change.
6. Confirm that invariant globalization is compatible with all fixtures. The
   converter already forces invariant numeric culture, so the application
   does not currently depend on a locale-specific culture.

Example publish commands:

```powershell
dotnet publish .\project\metaf.csproj -c Release -r win-x64 --self-contained true -p:PublishAot=true
dotnet publish .\project\metaf.csproj -c Release -r win-arm64 --self-contained true -p:PublishAot=true
```

```bash
dotnet publish ./project/metaf.csproj -c Release -r linux-x64 --self-contained true -p:PublishAot=true
dotnet publish ./project/metaf.csproj -c Release -r linux-arm64 --self-contained true -p:PublishAot=true
```

Acceptance criterion: each publish completes with no unresolved AOT or trim
warnings, and produces a single runnable executable plus optional debug symbols
only in the build artifact directory.

### Phase 4: Add release packaging and clean-machine tests

1. Build RIDs in isolated Windows and Linux CI jobs.
2. Publish zipped artifacts with:
   - the platform executable;
   - `_OverwriteDest.bat` in Windows archives only;
   - `metafREADME.af`, `metafReference.af`, and the optional editor syntax
     files; and
   - a short release readme naming the supported OS and architecture.
3. Do not include `metaf.dll` or `metaf.runtimeconfig.json` in a Native AOT
   release.
4. Generate SHA-256 checksums and an SBOM.
5. Code-sign the Windows executable if distribution will extend beyond a
   private user group. Signing does not replace runtime testing, but it
   reduces SmartScreen and reputation prompts.
6. Run each artifact on a clean machine or container that has no `dotnet`
   command.
7. Run `ldd` on Linux artifacts and document the exact final native
   dependencies rather than assuming they match a self-contained framework
   build.
8. Preserve debug symbols as separate CI artifacts; do not require them for
   execution.

## Build prerequisites

### Windows build machine

The build machine, not the end-user machine, needs:

- A supported Windows x64 host.
- .NET 10 SDK.
- Visual Studio 2026 or Visual Studio Build Tools 2026 with the C++ desktop
  development workload.
- Target-specific C++ build tools when cross-compiling architectures.
- NuGet access to restore the Microsoft Native AOT compiler package.

The end user's fully patched Windows 11 or supported Windows 10
LTSC/Enterprise installation needs no .NET runtime and no Visual Studio
Redistributable installation package if the final executable links only
against the standard Win32/UCRT components available on that operating system.
Verify this on a clean virtual machine with the runtime isolated from the
build toolchain.

Microsoft lists supported current Windows targets as Windows 11 and Windows
10 LTSC/Enterprise. Windows 10 x64/Arm64 support is limited to enterprise
servicing releases; ordinary unsupported Windows 10 consumer releases should
not be advertised as tested release targets.

### Ubuntu build machine

The build machine needs:

- Ubuntu 26.04 LTS for the recommended compatibility baseline, or the same
  older supported baseline used for all published Linux builds.
- .NET 10 SDK.
- `clang` and the standard native build toolchain.
- NuGet access to restore the Native AOT compiler package.

Example build packages:

```bash
sudo apt-get update
sudo apt-get install -y dotnet-sdk-10.0 clang
```

Build in Ubuntu 26.04 and test on both 26.04 and 26.10. Do not build an
artifact only on 26.10 and then promise it for 26.04: a Native AOT binary
built on a newer Linux environment is not expected to run on an older one.

### Ubuntu end-user system

The end user needs:

- No .NET SDK and no .NET runtime.
- The native executable bit set: `chmod +x ./metaf`.
- The standard C/runtime libraries normally present in a supported Ubuntu
  desktop or server installation.

For a base or minimal Ubuntu image, Microsoft's documented self-contained
dependencies for 26.04/26.10 are:

```text
ca-certificates
libbrotli1
libc6
libgcc-s1
libgssapi-krb5-2
libicu78
libssl3t64
libstdc++6
tzdata
zlib1g
```

Native AOT does not require `libgcc-s1` or `libstdc++6`, and
`InvariantGlobalization=true` removes the `libicu78` requirement. The final
release validation should inspect the published binary and reduce the list
to the actual linked dependencies. Any remaining packages can be documented
and installed with `apt`; for example:

```bash
sudo apt-get install -y ca-certificates libbrotli1 libc6 \
  libgssapi-krb5-2 libssl3t64 tzdata zlib1g
```

## Release acceptance criteria

The update is complete only when all of the following are true:

- A clean Windows 11 system with no .NET installation runs the `win-x64`
  executable and converts `.met` to `.af` and `.af` to `.met`.
- A supported Windows 10 Enterprise/LTSC system passes the same smoke test.
- Windows Arm64 artifacts are tested on native Arm64 hardware or an
  equivalent supported environment if that artifact is published.
- A clean Ubuntu 26.04 LTS environment and an Ubuntu 26.10 environment run the
  Linux artifact without installing `dotnet-runtime`.
- Every release produces exactly one executable for the selected runtime;
  no `.dll` or `.runtimeconfig.json` is required at run time.
- `-version`, `-help`, `-new`, and `-newnav` succeed with exit code `0`.
- Invalid arguments, missing files, malformed formats, and unwritable output
  return documented nonzero exit codes without waiting for Enter.
- The converter fixture suite passes on Windows and Ubuntu.
- Baseline and Native AOT outputs match for all non-path-sensitive conversion
  cases.
- Automatic output is placed beside the input file and never overwrites an
  existing file.
- Explicit output still overwrites only the path the user requested.
- A source build, publish, clean-machine run, checksum, and archive listing
  are saved as release evidence.

## Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| AOT/trimming changes a format path at runtime | High | Enable analyzers, compare fixture output against the framework-dependent build, and treat unresolved warnings as release blockers. |
| Current `.met`/`.nav` handling has hidden behavioral quirks | High | Freeze behavior with a broad fixture corpus before refactoring. |
| Windows or Linux library dependencies remain | Medium | Test on clean systems and inspect PE/Linux dependency output and `ldd`. |
| Linux artifact targets the wrong glibc floor | High | Build on Ubuntu 26.04 LTS and test on 26.04 plus 26.10. |
| Unsigned Windows binary triggers reputation warnings | Medium | Code-sign release artifacts and publish checksums. |
| The Native AOT executable is larger than the current apphost | Low | Use trimming/size optimization; prioritize zero-runtime setup over minimum file size. |
| Regex-heavy code loses startup performance under AOT | Low | Benchmark; adopt source-generated regex only where the benchmark justifies it. |
| CLI changes break automation scripts | Medium | Keep existing commands and argument forms, add warnings where possible, and document intentional safety changes. |

## Packaging alternatives

### Self-contained single-file .NET fallback

If a Native AOT warning cannot be resolved safely, publish a self-contained,
single-file .NET 10 build:

```powershell
dotnet publish .\project\metaf.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true
```

This still avoids a machine-wide .NET installation, but it embeds and extracts
managed components into memory and is less strictly native than Native AOT.
It is a practical fallback, not the first choice for the stated standalone
requirement.

### C/C++ rewrite

A C or C++ port would remove the embedded .NET runtime and could rely almost
entirely on Win32/UCRT on Windows and libc/libstdc++ on Linux. It would require
reimplementing and retesting:

- all condition/action/nav mappings;
- the AF parser and VirindiTank binary-style text serializer;
- string escaping and the `CreateView` special case;
- regular-expression matching;
- help/reference asset embedding;
- invariant numeric parsing; and
- the cross-platform CLI and file I/O.

Choose this option only if distribution policy rejects Native AOT's embedded
.NET runtime. It is not needed merely to meet the no-installed-runtime goal.

## External references

- [Microsoft Native AOT deployment overview](https://learn.microsoft.com/en-us/dotnet/core/deploying/native-aot/)
- [Microsoft .NET single-file deployment overview](https://learn.microsoft.com/en-us/dotnet/core/deploying/single-file/overview)
- [Microsoft .NET installation and support on Windows](https://learn.microsoft.com/en-us/dotnet/core/install/windows)
- [Microsoft .NET installation and native dependencies on Ubuntu](https://learn.microsoft.com/en-us/dotnet/core/install/linux-ubuntu-install)
- [Ubuntu release cycle](https://ubuntu.com/about/release-cycle)

> Review note: This outline was prepared with AI assistance. A project maintainer
> should verify release targets, compatibility claims, and publication policy
> before implementation begins.