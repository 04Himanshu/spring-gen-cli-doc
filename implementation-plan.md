# Spring-Gen CLI — Analysis & Implementation Plan

> **Target Version:** `0.1.0` (Phase 1 Core + Phase 2 `template` Preview)  
> **Tech Stack:** Java `25` · Maven · Picocli · `java.net.http.HttpClient` · Jackson / SnakeYAML · JUnit 5  
> **Reference:** `Spring-Gen CLI — Complete Documentation & Reference`

---

## 1. Document Analysis & Architectural Findings

### 1.1 Core Capabilities Identified
1. **CLI Surface (Picocli-style):**
   - Root command `spring-gen` with `-h`/`--help` and `-V`/`--version` (`spring-gen 0.1.0`).
   - Five subcommands: `create`, `deps`, `install`, `upgrade`, and `template` (Phase 2 preview).
2. **Spring Initializr Integration:**
   - `deps` queries Initializr metadata, caches it for **24 hours** at `~/.spring-gen/cache/initializr-metadata.json`, and supports keyword filtering across dependency `id`, `name`, and `description`.
   - `create` downloads a Maven project archive from Spring Initializr (`start.spring.io`) using `-g`, `-j`, `-b`, `-d`, and default dependencies (`web`, `actuator`, `validation` unless `--minimal` is set).
3. **Enterprise Feature Layering (Post-Generation):**
   - `--mysql`: Injects `data-jpa`, `mysql`, `flyway` into Initializr request and merges MySQL/Flyway config into `src/main/resources/application.yml`.
   - `--jwt`: Injects `security` into Initializr request and generates `config/SecurityConfig.java` (stateless JWT setup).
   - `--swagger`: Edits `pom.xml` to add `org.springdoc:springdoc-openapi-starter-webmvc-ui:3.2.0` and generates `config/OpenApiConfig.java`.
   - `--docker`: Generates a multi-stage `Dockerfile` and `docker-compose.yml`.
   - `--ci`: Generates `.github/workflows/ci.yml`.
4. **Self-Management & Distribution:**
   - `install`: Copies `spring-gen.jar` to `~/.spring-gen/bin` (or `--dir`), writes `spring-gen.cmd` (Windows) / `spring-gen` (Unix), and updates user `PATH` (unless `--skip-path`).
   - `upgrade`: Downloads latest `spring-gen.jar` from GitHub Releases (or `--url`) into `--dir`.
   - One-line installers: `install.ps1` (with TLS 1.2 compatibility) and `install.sh`.

### 1.2 Technical Gaps & Design Decisions to Address
| Area | Observation / Gap in Spec | Implementation Decision |
| :--- | :--- | :--- |
| **`application.yml` vs `.properties`** | Initializr defaults to `application.properties`, while `--mysql` specifies merging into `src/main/resources/application.yml`. | Request/ensure `application.yml` exists (or convert/remove empty `application.properties`) and use a deterministic YAML merge utility. |
| **`--jwt` Scope** | Spec states `security` dependency + `config/SecurityConfig.java` with stateless JWT config. | Generate a compilable `SecurityConfig.java` (using Spring Security `SecurityFilterChain` + `SessionCreationPolicy.STATELESS` + `JwtDecoder` / `oauth2ResourceServer` or minimal JWT filter) so `./mvnw test` and `./mvnw spring-boot:run` succeed out of the box. |
| **Windows Self-Upgrade Lock** | Running `java -jar ~/.spring-gen/bin/spring-gen.jar upgrade` locks the JAR file on Windows. | Download to `spring-gen.jar.new`; on Unix, atomically move; on Windows, spawn a short detached `cmd /c` / PowerShell swapper after JVM exit (or stage replacement). |
| **Target Directory Safety** | `create` must not overwrite an existing `<outputDir>/<projectName>`. | Validate target path existence *before* calling Initializr or writing files; exit with a clear non-zero error. |
| **Java 25 + Boot 4.0.0** | Bleeding-edge defaults require matching Maven compiler & fat-JAR plugins. | Configure `maven-compiler-plugin` (`<release>25</release>`) and `maven-shade-plugin` (with `Main-Class` manifest) for a single runnable `target/spring-gen.jar`. |
| **Phase 2 (`template`)** | Marked as Phase 2 Preview. | Implement `template` command group with `list` (built-in templates) and clear "Phase 2" stubs/flags for `install` and `update` so CLI help matches docs. |

---

## 2. Proposed Repository Structure

```text
spring-gen-cli/
├── pom.xml
├── scripts/
│   ├── install.ps1
│   └── install.sh
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── release.yml
└── src/
    ├── main/
    │   ├── java/com/devata/springgen/
    │   │   ├── SpringGenApp.java                  # Entrypoint + Picocli root command
    │   │   ├── command/
    │   │   │   ├── CreateCommand.java             # `spring-gen create`
    │   │   │   ├── DepsCommand.java               # `spring-gen deps`
    │   │   │   ├── InstallCommand.java            # `spring-gen install`
    │   │   │   ├── UpgradeCommand.java            # `spring-gen upgrade`
    │   │   │   └── TemplateCommand.java           # `spring-gen template` (Phase 2)
    │   │   ├── client/
    │   │   │   └── InitializrClient.java          # HTTP client for metadata & starter zip
    │   │   ├── cache/
    │   │   │   └── MetadataCache.java             # 24h TTL cache in ~/.spring-gen/cache
    │   │   ├── generator/
    │   │   │   ├── ProjectGenerator.java          # Orchestrates Initializr + feature layers
    │   │   │   ├── PomEditor.java                 # XML/DOM dependency injection (e.g. Swagger)
    │   │   │   ├── YamlMerger.java                # Merges application.yml sections
    │   │   │   └── feature/
    │   │   │       ├── FeatureLayer.java          # Interface for enterprise flags
    │   │   │       ├── MysqlFeature.java          # --mysql
    │   │   │       ├── JwtFeature.java            # --jwt
    │   │   │       ├── SwaggerFeature.java        # --swagger
    │   │   │       ├── DockerFeature.java         # --docker
    │   │   │       └── CiFeature.java             # --ci
    │   │   ├── os/
    │   │   │   ├── LauncherGenerator.java         # Writes spring-gen.cmd / spring-gen
    │   │   │   └── PathUpdater.java               # Windows Registry + Unix shell rc PATH
    │   │   └── model/
    │   │       ├── CreateOptions.java
    │   │       └── InitializrMetadata.java
    │   └── resources/
    │       └── templates/                         # Mustache/text templates for generated files
    │           ├── SecurityConfig.java.tpl
    │           ├── OpenApiConfig.java.tpl
    │           ├── Dockerfile.tpl
    │           ├── docker-compose.yml.tpl
    │           ├── ci.yml.tpl
    │           └── application-mysql.yml.tpl
    └── test/
        └── java/com/devata/springgen/
            ├── command/                           # CLI parsing & validation tests
            ├── cache/                             # Cache TTL & filtering tests
            └── generator/                         # PomEditor, YamlMerger, FeatureLayer tests
```

---

## 3. Phased Implementation Plan

### Phase 1: Project Bootstrap & CLI Skeleton
**Goal:** Buildable Java 25 Maven project producing an executable `target/spring-gen.jar` with Picocli command routing.

1. **Initialize `pom.xml`:**
   - Java `25`, UTF-8 encoding.
   - Dependencies: `info.picocli:picocli`, `com.fasterxml.jackson.core:jackson-databind`, `org.yaml:snakeyaml`, and `org.junit.jupiter:junit-jupiter` (test).
   - Plugins: `maven-compiler-plugin` (`release=25`), `maven-surefire-plugin`, and `maven-shade-plugin` (configured to produce `target/spring-gen.jar` with `Main-Class: com.devata.springgen.SpringGenApp`).
2. **Create `SpringGenApp.java`:**
   - Annotate with `@Command(name = "spring-gen", mixinStandardHelpOptions = true, version = "spring-gen 0.1.0", subcommands = { ... })`.
   - Verify `java -jar target/spring-gen.jar --version` outputs `spring-gen 0.1.0` and `--help` lists all subcommands.

**Exit Criteria:** `mvn clean package` succeeds; `--version` and `--help` work as documented.

---

### Phase 2: Spring Initializr Client, Metadata Cache & `deps` Command
**Goal:** Query, cache, and search Spring Initializr dependencies.

1. **`InitializrClient.java`:**
   - Use `java.net.http.HttpClient` with sensible connect/read timeouts and `Accept: application/vnd.initializr.v2.2+json` for `https://start.spring.io/metadata/client`.
   - Implement `downloadStarterZip(CreateOptions)` calling `https://start.spring.io/starter.zip` with query params (`type=maven-project`, `language=java`, `bootVersion`, `javaVersion`, `groupId`, `artifactId`, `name`, `packageName`, `dependencies`).
2. **`MetadataCache.java`:**
   - Store JSON at `~/.spring-gen/cache/initializr-metadata.json`.
   - Check `Files.getLastModifiedTime` against a 24-hour TTL; fetch fresh metadata on miss/expiry, with graceful fallback to stale cache if offline.
3. **`DepsCommand.java`:**
   - Accept optional positional `[keyword]`.
   - Parse dependency groups from cached metadata and filter case-insensitively on `id`, `name`, and `description`.
   - Render aligned table output (`ID | Name | Description`).

**Exit Criteria:** `spring-gen deps` and `spring-gen deps postgres` display accurate results and populate `~/.spring-gen/cache/initializr-metadata.json`.

---

### Phase 3: Core `create` Command & Archive Extraction
**Goal:** Generate a clean base Spring Boot Maven project into `<outputDir>/<projectName>`.

1. **`CreateCommand.java` & `CreateOptions.java`:**
   - Positional `<projectName>`.
   - Options: `-g`/`--group` (default `com.devata`), `-j`/`--java` (default `25`), `-b`/`--boot` (default `4.0.0`), `-o`/`--output` (default `.`), `-d`/`--deps`/`--dependencies` (comma-separated), `--minimal`, and enterprise flags (`--mysql`, `--jwt`, `--docker`, `--swagger`, `--ci`).
2. **Pre-flight Validation:**
   - Resolve `targetDir = outputDir.resolve(projectName)`.
   - Fail fast if `targetDir` already exists (matching Troubleshooting section).
3. **Dependency Resolution:**
   - Start with `Set<String> deps`.
   - Unless `--minimal` is passed, add `web`, `actuator`, `validation`.
   - Add user-supplied `-d` dependencies.
   - Allow enterprise flags (`--mysql`, `--jwt`) to append their Initializr IDs (`data-jpa`, `mysql`, `flyway`, `security`) before calling `InitializrClient`.
4. **ZIP Extraction:**
   - Safely extract `starter.zip` into `targetDir` (with Zip Slip path-traversal guard) and preserve executable permission (`chmod +x`) on `mvnw` on Unix.

**Exit Criteria:** `spring-gen create myapp -d data-jpa,postgresql,lombok` and `--minimal` produce runnable Maven projects.

---

### Phase 4: Enterprise Feature Layers
**Goal:** Implement modular post-generation transformations for each enterprise flag.

1. **`FeatureLayer` Interface & `ProjectGenerator` Pipeline:**
   - Execute enabled `FeatureLayer` implementations in deterministic order after ZIP extraction.
2. **`MysqlFeature` (`--mysql`):**
   - Initializr deps: `data-jpa`, `mysql`, `flyway`.
   - `YamlMerger`: Deep-merge MySQL datasource + JPA + Flyway configuration into `src/main/resources/application.yml` (using environment variable defaults like `${DB_HOST:localhost}`, `${DB_PORT:3306}`, etc., matching `docker-compose.yml`).
   - Create `src/main/resources/db/migration/.gitkeep` (or initial placeholder).
3. **`JwtFeature` (`--jwt`):**
   - Initializr dep: `security`.
   - Generate `src/main/java/<basePackage>/config/SecurityConfig.java` with `@Configuration`, `@EnableWebSecurity`, `SecurityFilterChain` bean, `SessionCreationPolicy.STATELESS`, CSRF disabled for stateless APIs, and permit-all rules for `/actuator/health` and Swagger endpoints (`/v3/api-docs/**`, `/swagger-ui/**`, `/swagger-ui.html`).
4. **`SwaggerFeature` (`--swagger`):**
   - `PomEditor`: Parse `pom.xml` safely via DOM (`DocumentBuilderFactory`) and append `org.springdoc:springdoc-openapi-starter-webmvc-ui` (`3.2.0`) if not already present.
   - Generate `src/main/java/<basePackage>/config/OpenApiConfig.java` with `@Configuration` and `OpenAPI` bean metadata (plus JWT bearer security scheme if `--jwt` is also enabled).
5. **`DockerFeature` (`--docker`):**
   - Generate multi-stage `Dockerfile` (Maven/JDK 25 build stage -> JRE 25 runtime stage, `EXPOSE 8080`, non-root user).
   - Generate `docker-compose.yml` with `app` service (and `mysql` service + healthcheck + volume if `--mysql` is enabled).
6. **`CiFeature` (`--ci`):**
   - Generate `.github/workflows/ci.yml` triggered on `push` / `pull_request` to `main`, setting up Java 25 (`actions/setup-java@v4`), caching Maven, and running `./mvnw -B verify` (or `test package`).

**Exit Criteria:** `spring-gen create myapp --mysql --jwt --docker --swagger --ci` produces a project that compiles cleanly with `./mvnw test-compile` (and `./mvnw package -DskipTests`).

---

### Phase 5: Self-Installer, Upgrader & Distribution Scripts
**Goal:** Seamless installation, `PATH` integration, and self-upgrade across Windows, macOS, and Linux.

1. **`InstallCommand.java` (`spring-gen install [--dir] [--skip-path]`):**
   - Locate currently running JAR via `ProtectionDomain.getCodeSource().getLocation()`.
   - Copy to `<installDir>/spring-gen.jar` (default `~/.spring-gen/bin`).
   - `LauncherGenerator`:
     - Windows: Write `spring-gen.cmd` (`@echo off\r\njava -jar "%~dp0spring-gen.jar" %*\r\n`).
     - macOS/Linux: Write `spring-gen` (`#!/usr/bin/env sh\nexec java -jar "$(dirname "$0")/spring-gen.jar" "$@"\n`) and `chmod +x`.
   - `PathUpdater` (when `--skip-path` is false):
     - Windows: Read/update user `PATH` via `reg query HKCU\Environment /v Path` and `setx` / PowerShell `[Environment]::SetEnvironmentVariable(..., 'User')` idempotently.
     - macOS/Linux: Append `export PATH="$HOME/.spring-gen/bin:$PATH"` idempotently to `~/.zshrc` / `~/.bashrc` / `~/.profile`.
2. **`UpgradeCommand.java` (`spring-gen upgrade [--url] [--dir]`):**
   - Download new JAR to `<installDir>/spring-gen.jar.tmp`, verify it is a valid ZIP/JAR, then replace `spring-gen.jar` (using detached post-exit swap on Windows if locked).
3. **One-Line Installer Scripts (`scripts/install.ps1`, `scripts/install.sh`):**
   - Download `spring-gen.jar` from `releases/latest/download/spring-gen.jar` to temp dir and invoke `java -jar <temp>/spring-gen.jar install`.
4. **Release Automation (`.github/workflows/release.yml`):**
   - On tag `v*`, run `mvn clean package`, and upload `target/spring-gen.jar`, `scripts/install.ps1`, and `scripts/install.sh` to GitHub Releases.

**Exit Criteria:** Fresh install via `java -jar target/spring-gen.jar install` works on Windows and Unix; `spring-gen --version` works in a new terminal.

---

### Phase 6: `template` Command Preview & Automated Testing
**Goal:** Complete Phase 2 preview surface and ensure high test coverage.

1. **`TemplateCommand.java`:**
   - Subcommands: `list`, `install <templateName>`, `update`.
   - `list` displays built-in enterprise templates (`mysql`, `jwt`, `docker`, `swagger`, `ci`).
   - `install` and `update` print clear Phase 2 roadmap messages (or read from a configurable registry URL once Phase 2 lands).
2. **Test Suite:**
   - Unit tests for `MetadataCache` (TTL expiry, keyword filtering).
   - Unit tests for `PomEditor` (idempotent dependency insertion) and `YamlMerger` (nested key merging without clobbering).
   - Unit tests for `CreateCommand` flag combinations (`--minimal`, `-d`, `--mysql --jwt --swagger --docker --ci`, existing-dir error).
   - Integration test (optional/tagged) verifying `./mvnw compile` on a generated project.

---

## 4. Verification Checklist

- [ ] `mvn clean package` produces `target/spring-gen.jar` on Java 25.
- [ ] `java -jar target/spring-gen.jar --version` prints `spring-gen 0.1.0`.
- [ ] `spring-gen deps kafka` caches metadata and filters results.
- [ ] `spring-gen create demo --minimal -d web,lombok` excludes `actuator` and `validation`.
- [ ] `spring-gen create enterprise --mysql --jwt --docker --swagger --ci` generates all expected config files, `pom.xml` dependency, `Dockerfile`, `docker-compose.yml`, and `.github/workflows/ci.yml`.
- [ ] Re-running `spring-gen create` on an existing folder fails cleanly without overwriting.
- [ ] `spring-gen install` creates OS launcher and updates user `PATH`.
