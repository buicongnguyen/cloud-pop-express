using UnityEngine;

public sealed class CloudPopGame : MonoBehaviour
{
    private sealed class Upgrade
    {
        public string Id { get; }
        public string Name { get; }
        public string Description { get; }
        public float BaseCost { get; }
        public int Owned { get; set; }

        public Upgrade(string id, string name, string description, float baseCost)
        {
            Id = id;
            Name = name;
            Description = description;
            BaseCost = baseCost;
        }
    }

    private const float OrbBaseSize = 176f;
    private const float BonusBaseSize = 112f;
    private const float PlayPadding = 24f;
    private const float PlayTopSafeZone = 82f;

    private readonly Upgrade[] upgrades =
    {
        new("tap", "Tap Power", "+1 star per pop.", 25f),
        new("auto", "Auto Pop", "+0.8 stars each second.", 50f),
        new("combo", "Combo Saver", "+0.25s combo grace.", 82f),
        new("orb", "Orb Size", "Makes the orb easier to hit.", 115f),
    };

    private float stars;
    private float lifetimeStars;
    private float tapPower = 1f;
    private float autoPopRate;
    private float comboTimer;
    private float comboWindow = 1.1f;
    private float orbSizeBonus;
    private float bonusSpawnInterval = 7f;
    private float bonusSpawnTimer = 4f;
    private float bonusLife;
    private int combo = 1;
    private int bestCombo = 1;
    private bool bonusVisible;

    private Vector2 orbPosition = new(260f, 240f);
    private Vector2 orbVelocity = new(205f, 150f);
    private Rect gameplayRect;
    private Rect shopRect;
    private Rect orbRect;
    private Rect bonusRect;
    private Vector2Int lastScreenSize;

    private Texture2D pixel;
    private GUIStyle titleStyle;
    private GUIStyle valueStyle;
    private GUIStyle bodyStyle;
    private GUIStyle noteStyle;
    private GUIStyle orbStyle;
    private GUIStyle bonusStyle;
    private GUIStyle upgradeStyle;

    [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
    private static void Bootstrap()
    {
        if (FindAnyObjectByType<CloudPopGame>() != null)
        {
            return;
        }

        EnsureCamera();

        var root = new GameObject("Cloud Pop Runtime");
        root.AddComponent<CloudPopGame>();
    }

    private static void EnsureCamera()
    {
        if (Camera.main != null)
        {
            return;
        }

        var camGo = new GameObject("Main Camera");
        camGo.tag = "MainCamera";

        var cam = camGo.AddComponent<Camera>();
        cam.clearFlags = CameraClearFlags.SolidColor;
        cam.backgroundColor = new Color(0.05f, 0.11f, 0.16f, 1f);
        cam.transform.position = new Vector3(0f, 0f, -10f);
        cam.orthographic = true;
        cam.orthographicSize = 5f;

        camGo.AddComponent<AudioListener>();
    }

    private void Awake()
    {
        DontDestroyOnLoad(gameObject);
        RefreshLayout(forceCenter: true);
    }

    private void Update()
    {
        if (lastScreenSize.x != Screen.width || lastScreenSize.y != Screen.height)
        {
            RefreshLayout(forceCenter: false);
        }

        if (autoPopRate > 0f)
        {
            GrantStars(autoPopRate * Time.deltaTime);
        }

        if (comboTimer > 0f)
        {
            comboTimer -= Time.deltaTime;
            if (comboTimer <= 0f)
            {
                combo = 1;
            }
        }

        MoveOrb(Time.deltaTime);
        UpdateBonus(Time.deltaTime);
    }

    private void OnGUI()
    {
        EnsureStyles();

        DrawRect(new Rect(0f, 0f, Screen.width, Screen.height), new Color(0.03f, 0.08f, 0.13f, 1f));
        DrawRect(gameplayRect, new Color(0.06f, 0.14f, 0.22f, 1f));
        DrawBorder(gameplayRect, new Color(0.17f, 0.31f, 0.47f, 1f));
        DrawRect(shopRect, new Color(0.97f, 0.98f, 1f, 1f));
        DrawBorder(shopRect, new Color(0.82f, 0.85f, 0.89f, 1f));

        GUI.Label(new Rect(gameplayRect.x + 18f, gameplayRect.y + 14f, gameplayRect.width - 36f, 48f), CurrentStatusText(), bodyStyle);

        if (GUI.Button(orbRect, "POP", orbStyle))
        {
            HitOrb();
        }

        if (bonusVisible && GUI.Button(bonusRect, "GOLD!", bonusStyle))
        {
            HitBonus();
        }

        GUI.Label(new Rect(shopRect.x + 18f, shopRect.y + 16f, shopRect.width - 36f, 42f), "Cloud Pop Express", titleStyle);
        GUI.Label(new Rect(shopRect.x + 18f, shopRect.y + 60f, shopRect.width - 36f, 36f), $"Stars: {FormatNumber(stars)}", valueStyle);
        GUI.Label(
            new Rect(shopRect.x + 18f, shopRect.y + 100f, shopRect.width - 36f, 92f),
            $"Tap {FormatNumber(tapPower)}   Auto {FormatNumber(autoPopRate)}/s\nCombo x{combo}   Best x{bestCombo}\nLifetime total {FormatNumber(lifetimeStars)}",
            bodyStyle
        );
        GUI.Label(
            new Rect(shopRect.x + 18f, shopRect.y + 188f, shopRect.width - 36f, 54f),
            "Prototype direction: a simple clicker plus moving-target arcade loop for quick onboarding.",
            noteStyle
        );
        GUI.Label(
            new Rect(shopRect.x + 18f, shopRect.y + 244f, shopRect.width - 36f, 54f),
            "Research signal: CrazyGames clickers are active, and simple timing games also appear on CrazyGames Kids.",
            noteStyle
        );
        GUI.Label(new Rect(shopRect.x + 18f, shopRect.y + 304f, shopRect.width - 36f, 28f), "Upgrades", valueStyle);

        float y = shopRect.y + 338f;
        for (int i = 0; i < upgrades.Length; i++)
        {
            Upgrade upgrade = upgrades[i];
            float cost = UpgradeCost(upgrade);
            bool canAfford = stars >= cost;

            GUI.enabled = canAfford;
            if (GUI.Button(
                    new Rect(shopRect.x + 18f, y, shopRect.width - 36f, 72f),
                    $"{(canAfford ? "Buy" : "Need")} {upgrade.Name} ({upgrade.Owned})\n{upgrade.Description}\nCost: {FormatNumber(cost)} stars",
                    upgradeStyle))
            {
                BuyUpgrade(i);
            }
            GUI.enabled = true;

            y += 82f;
        }
    }

    private void MoveOrb(float deltaTime)
    {
        orbPosition += orbVelocity * deltaTime;

        Vector2 min = new(gameplayRect.x + PlayPadding, gameplayRect.y + PlayTopSafeZone);
        Vector2 max = new(
            gameplayRect.xMax - orbRect.width - PlayPadding,
            gameplayRect.yMax - orbRect.height - PlayPadding
        );

        max.x = Mathf.Max(max.x, min.x);
        max.y = Mathf.Max(max.y, min.y);

        if (orbPosition.x < min.x || orbPosition.x > max.x)
        {
            orbPosition.x = Mathf.Clamp(orbPosition.x, min.x, max.x);
            orbVelocity.x *= -1f;
        }

        if (orbPosition.y < min.y || orbPosition.y > max.y)
        {
            orbPosition.y = Mathf.Clamp(orbPosition.y, min.y, max.y);
            orbVelocity.y *= -1f;
        }

        orbRect = new Rect(orbPosition.x, orbPosition.y, orbRect.width, orbRect.height);
    }

    private void UpdateBonus(float deltaTime)
    {
        if (bonusVisible)
        {
            bonusLife -= deltaTime;
            if (bonusLife <= 0f)
            {
                HideBonus();
            }

            return;
        }

        bonusSpawnTimer -= deltaTime;
        if (bonusSpawnTimer <= 0f)
        {
            ShowBonus();
        }
    }

    private void ShowBonus()
    {
        float minX = gameplayRect.x + PlayPadding;
        float maxX = gameplayRect.xMax - bonusRect.width - PlayPadding;
        float minY = gameplayRect.y + PlayTopSafeZone + 20f;
        float maxY = gameplayRect.yMax - bonusRect.height - PlayPadding;

        maxX = Mathf.Max(maxX, minX);
        maxY = Mathf.Max(maxY, minY);

        bonusVisible = true;
        bonusLife = 2.6f;
        bonusRect = new Rect(
            UnityEngine.Random.Range(minX, maxX),
            UnityEngine.Random.Range(minY, maxY),
            bonusRect.width,
            bonusRect.height
        );
    }

    private void HideBonus()
    {
        bonusVisible = false;
        bonusLife = 0f;
        bonusSpawnTimer = bonusSpawnInterval * UnityEngine.Random.Range(0.8f, 1.2f);
    }

    private void HitOrb()
    {
        float gained = tapPower * combo;
        GrantStars(gained);
        comboTimer = comboWindow;
        combo = Mathf.Min(combo + 1, 30);
        bestCombo = Mathf.Max(bestCombo, combo);

        orbVelocity += new Vector2(UnityEngine.Random.Range(-24f, 24f), UnityEngine.Random.Range(-18f, 18f));

        if (orbVelocity.sqrMagnitude < 1f)
        {
            orbVelocity = new Vector2(205f, 150f);
        }

        float speed = Mathf.Clamp(orbVelocity.magnitude, 170f, 360f);
        orbVelocity = orbVelocity.normalized * speed;
    }

    private void HitBonus()
    {
        float gained = Mathf.Max(24f, 18f + combo * 6f);
        GrantStars(gained);
        combo = Mathf.Min(combo + 2, 30);
        bestCombo = Mathf.Max(bestCombo, combo);
        comboTimer = comboWindow + 0.2f;
        HideBonus();
    }

    private void BuyUpgrade(int index)
    {
        Upgrade upgrade = upgrades[index];
        float cost = UpgradeCost(upgrade);

        if (stars < cost)
        {
            return;
        }

        stars -= cost;
        upgrade.Owned += 1;

        switch (upgrade.Id)
        {
            case "tap":
                tapPower += 1f;
                break;
            case "auto":
                autoPopRate += 0.8f;
                break;
            case "combo":
                comboWindow += 0.25f;
                break;
            case "orb":
                orbSizeBonus += 16f;
                break;
        }

        RefreshLayout(forceCenter: false);
    }

    private void GrantStars(float amount)
    {
        stars += amount;
        lifetimeStars += amount;
    }

    private void RefreshLayout(bool forceCenter)
    {
        lastScreenSize = new Vector2Int(Screen.width, Screen.height);

        float margin = 20f;
        float shopWidth = Mathf.Clamp(Screen.width * 0.31f, 290f, 360f);
        float playWidth = Mathf.Max(320f, Screen.width - shopWidth - margin * 3f);
        float panelHeight = Mathf.Max(280f, Screen.height - margin * 2f);

        gameplayRect = new Rect(margin, margin, playWidth, panelHeight);
        shopRect = new Rect(gameplayRect.xMax + margin, margin, Mathf.Max(280f, Screen.width - playWidth - margin * 3f), panelHeight);

        float orbSize = OrbBaseSize + orbSizeBonus;
        float bonusSize = BonusBaseSize;

        if (forceCenter)
        {
            orbPosition = new Vector2(
                gameplayRect.x + gameplayRect.width * 0.38f,
                gameplayRect.y + gameplayRect.height * 0.44f
            );
        }

        orbRect = new Rect(orbPosition.x, orbPosition.y, orbSize, orbSize);
        bonusRect = new Rect(
            gameplayRect.x + gameplayRect.width * 0.68f,
            gameplayRect.y + gameplayRect.height * 0.28f,
            bonusSize,
            bonusSize
        );

        ClampRectsInsidePlayfield();
    }

    private void ClampRectsInsidePlayfield()
    {
        float orbMinX = gameplayRect.x + PlayPadding;
        float orbMaxX = gameplayRect.xMax - orbRect.width - PlayPadding;
        float orbMinY = gameplayRect.y + PlayTopSafeZone;
        float orbMaxY = gameplayRect.yMax - orbRect.height - PlayPadding;

        orbMaxX = Mathf.Max(orbMaxX, orbMinX);
        orbMaxY = Mathf.Max(orbMaxY, orbMinY);

        orbPosition.x = Mathf.Clamp(orbPosition.x, orbMinX, orbMaxX);
        orbPosition.y = Mathf.Clamp(orbPosition.y, orbMinY, orbMaxY);
        orbRect = new Rect(orbPosition.x, orbPosition.y, orbRect.width, orbRect.height);

        float bonusMinX = gameplayRect.x + PlayPadding;
        float bonusMaxX = gameplayRect.xMax - bonusRect.width - PlayPadding;
        float bonusMinY = gameplayRect.y + PlayTopSafeZone + 20f;
        float bonusMaxY = gameplayRect.yMax - bonusRect.height - PlayPadding;

        bonusMaxX = Mathf.Max(bonusMaxX, bonusMinX);
        bonusMaxY = Mathf.Max(bonusMaxY, bonusMinY);

        bonusRect = new Rect(
            Mathf.Clamp(bonusRect.x, bonusMinX, bonusMaxX),
            Mathf.Clamp(bonusRect.y, bonusMinY, bonusMaxY),
            bonusRect.width,
            bonusRect.height
        );
    }

    private float UpgradeCost(Upgrade upgrade)
    {
        return Mathf.Round(upgrade.BaseCost * Mathf.Pow(1.58f, upgrade.Owned));
    }

    private string CurrentStatusText()
    {
        if (comboTimer > 0f && combo > 1)
        {
            return $"Combo live for {comboTimer:0.0}s. Keep tapping the cloud orb and catch gold for a burst.";
        }

        return "Tap the moving cloud orb, keep the combo alive, and buy upgrades from the right.";
    }

    private static string FormatNumber(float value)
    {
        if (value >= 1000000f)
        {
            return $"{value / 1000000f:0.00}M";
        }

        if (value >= 1000f)
        {
            return $"{value / 1000f:0.0}K";
        }

        return Mathf.Abs(value - Mathf.Round(value)) < 0.05f ? Mathf.RoundToInt(value).ToString() : value.ToString("0.0");
    }

    private void EnsureStyles()
    {
        if (pixel != null)
        {
            return;
        }

        pixel = new Texture2D(1, 1, TextureFormat.RGBA32, false)
        {
            wrapMode = TextureWrapMode.Clamp
        };
        pixel.SetPixel(0, 0, Color.white);
        pixel.Apply();

        titleStyle = new GUIStyle(GUI.skin.label)
        {
            fontSize = 28,
            fontStyle = FontStyle.Bold,
            normal = { textColor = new Color(0.06f, 0.09f, 0.16f, 1f) }
        };

        valueStyle = new GUIStyle(GUI.skin.label)
        {
            fontSize = 22,
            fontStyle = FontStyle.Bold,
            normal = { textColor = new Color(0.07f, 0.09f, 0.13f, 1f) }
        };

        bodyStyle = new GUIStyle(GUI.skin.label)
        {
            fontSize = 17,
            wordWrap = true,
            normal = { textColor = new Color(0.96f, 0.98f, 1f, 1f) }
        };

        noteStyle = new GUIStyle(GUI.skin.label)
        {
            fontSize = 14,
            wordWrap = true,
            normal = { textColor = new Color(0.33f, 0.39f, 0.49f, 1f) }
        };

        orbStyle = MakeButtonStyle(
            new Color(0.55f, 0.94f, 0.67f, 1f),
            new Color(0.02f, 0.16f, 0.08f, 1f),
            26
        );

        bonusStyle = MakeButtonStyle(
            new Color(0.99f, 0.90f, 0.54f, 1f),
            new Color(0.30f, 0.15f, 0.03f, 1f),
            22
        );

        upgradeStyle = MakeButtonStyle(
            new Color(0.78f, 0.87f, 0.99f, 1f),
            new Color(0.10f, 0.18f, 0.32f, 1f),
            15
        );
        upgradeStyle.alignment = TextAnchor.UpperLeft;
        upgradeStyle.wordWrap = true;
        upgradeStyle.padding = new RectOffset(14, 14, 10, 10);
    }

    private GUIStyle MakeButtonStyle(Color fill, Color textColor, int fontSize)
    {
        Texture2D background = new Texture2D(1, 1, TextureFormat.RGBA32, false)
        {
            wrapMode = TextureWrapMode.Clamp
        };
        background.SetPixel(0, 0, fill);
        background.Apply();

        return new GUIStyle(GUI.skin.button)
        {
            fontSize = fontSize,
            fontStyle = FontStyle.Bold,
            alignment = TextAnchor.MiddleCenter,
            wordWrap = true,
            normal =
            {
                background = background,
                textColor = textColor
            },
            hover =
            {
                background = background,
                textColor = textColor
            },
            active =
            {
                background = background,
                textColor = textColor
            }
        };
    }

    private void DrawRect(Rect rect, Color color)
    {
        Color previous = GUI.color;
        GUI.color = color;
        GUI.DrawTexture(rect, pixel, ScaleMode.StretchToFill);
        GUI.color = previous;
    }

    private void DrawBorder(Rect rect, Color color)
    {
        DrawRect(new Rect(rect.x, rect.y, rect.width, 2f), color);
        DrawRect(new Rect(rect.x, rect.yMax - 2f, rect.width, 2f), color);
        DrawRect(new Rect(rect.x, rect.y, 2f, rect.height), color);
        DrawRect(new Rect(rect.xMax - 2f, rect.y, 2f, rect.height), color);
    }
}
