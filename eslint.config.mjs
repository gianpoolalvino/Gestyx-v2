import nx from "@nx/eslint-plugin";

export default [
    ...nx.configs["flat/base"],
    ...nx.configs["flat/typescript"],
    ...nx.configs["flat/javascript"],
    {
      "ignores": [
        "**/dist",
        "**/out-tsc",
        "**/vitest.config.*.timestamp*"
      ]
    },
    {
        files: [
            "**/*.ts",
            "**/*.tsx",
            "**/*.js",
            "**/*.jsx"
        ],
        rules: {
            "@nx/enforce-module-boundaries": [
                "error",
                {
                    enforceBuildableLibDependency: true,
                    allow: [
                        "^.*/eslint(\\.base)?\\.config\\.[cm]?[jt]s$"
                    ],
                    depConstraints: [
                        // El front solo puede usar código del front y lo compartido
                        { sourceTag: "platform:web",    onlyDependOnLibsWithTags: ["platform:web", "platform:shared"] },
                        { sourceTag: "platform:api",    onlyDependOnLibsWithTags: ["platform:api", "platform:shared"] },
                        { sourceTag: "platform:shared", onlyDependOnLibsWithTags: ["platform:shared"] },
                        { sourceTag: "scope:employees", onlyDependOnLibsWithTags: ["scope:employees", "scope:files", "scope:shared"] },
                        { sourceTag: "scope:inventory", onlyDependOnLibsWithTags: ["scope:inventory", "scope:files", "scope:shared"] },
                        // Archivos es un dominio de apoyo: no conoce a los de negocio.
                        { sourceTag: "scope:files",     onlyDependOnLibsWithTags: ["scope:files", "scope:shared"] },
                        { sourceTag: "scope:shared",    onlyDependOnLibsWithTags: ["scope:shared"] },
                        // Reglas por tipo (rol de la librería)
                        { sourceTag: "type:app",       onlyDependOnLibsWithTags: ["type:feature", "type:ui", "type:util", "type:contracts"] },
                        { sourceTag: "type:feature",   onlyDependOnLibsWithTags: ["type:ui", "type:util", "type:contracts"] },
                        { sourceTag: "type:ui",        onlyDependOnLibsWithTags: ["type:ui", "type:util", "type:contracts"] },
                        { sourceTag: "type:util",      onlyDependOnLibsWithTags: ["type:util", "type:contracts"] },
                        { sourceTag: "type:contracts", onlyDependOnLibsWithTags: ["type:contracts"] }
                    ]
                }
            ]
        }
    },
    {
        files: [
            "**/*.ts",
            "**/*.tsx",
            "**/*.cts",
            "**/*.mts",
            "**/*.js",
            "**/*.jsx",
            "**/*.cjs",
            "**/*.mjs"
        ],
        // Override or add rules here
        rules: {}
    }
];
