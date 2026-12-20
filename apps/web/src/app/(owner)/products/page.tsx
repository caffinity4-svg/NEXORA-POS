"use client";

import { useState, useMemo, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import {
  Package,
  Plus,
  Search,
  Filter,
  Barcode,
  Tag,
  DollarSign,
  TrendingUp,
  Percent,
  Edit2,
  Trash2,
  Sparkles,
  Layers,
  CheckCircle2,
  AlertTriangle,
  X,
  Coffee,
  Croissant,
  UtensilsCrossed,
  Image as ImageIcon,
  Upload,
  FileSpreadsheet,
  Download,
} from "lucide-react";
import * as XLSX from "xlsx";
import { api } from "@/lib/api";
import { STORAGE_KEYS, loadCollection, saveCollection } from "@/lib/local-store";
import { type ProductRecipeIngredient } from "@/lib/recipe-deduction";
import { formatMoney, cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";

interface CategoryItem {
  id: string;
  name: string;
  namebn?: string;
  color?: string;
  station?: "HOT_KITCHEN" | "BARISTA" | "BAKERY";
  _count?: { products: number };
}

interface ProductItem {
  id: string;
  name: string;
  namebn?: string;
  sku?: string;
  barcode?: string;
  basePrice: string;
  costPrice: string;
  taxRate: string;
  unit: string;
  stock?: number;
  imageUrl?: string;
  isActive: boolean;
  category?: { id: string; name: string; color?: string; station?: "HOT_KITCHEN" | "BARISTA" | "BAKERY" };
  recipe?: ProductRecipeIngredient[];
}

const DEMO_CATEGORIES: CategoryItem[] = [
  { id: "cat-1", name: "Beverages & Coffee", namebn: "কফি ও পানীয়", color: "#d4af37", station: "BARISTA", _count: { products: 4 } },
  { id: "cat-2", name: "Bakery & Desserts", namebn: "বেকারি ও ডেজার্ট", color: "#f59e0b", station: "BAKERY", _count: { products: 3 } },
  { id: "cat-3", name: "Grills & Steaks", namebn: "গ্রিল ও স্টেক", color: "#ef4444", station: "HOT_KITCHEN", _count: { products: 2 } },
  { id: "cat-4", name: "Mains & Bowls", namebn: "মেইনস ও বোউল", color: "#10b981", station: "HOT_KITCHEN", _count: { products: 3 } },
];

const DEMO_PRODUCTS: ProductItem[] = [
  {
    id: "p-1",
    name: "Signature Caramel Macchiato",
    namebn: "ক্যারামেল মাকিয়াটো",
    sku: "BEV-MAC-01",
    barcode: "8901234001",
    basePrice: "320.00",
    costPrice: "68.50",
    taxRate: "5",
    unit: "Cup",
    stock: 45,
    imageUrl: "https://images.unsplash.com/photo-1541167760496-1628856ab772?w=400&auto=format&fit=crop&q=80",
    isActive: true,
    category: { id: "cat-1", name: "Beverages & Coffee", color: "#d4af37" },
  },
  {
    id: "p-2",
    name: "Artisan Iced Flat White",
    namebn: "আইসড ফ্ল্যাট হোয়াইট",
    sku: "BEV-FLT-02",
    barcode: "8901234002",
    basePrice: "280.00",
    costPrice: "62.00",
    taxRate: "5",
    unit: "Cup",
    stock: 60,
    imageUrl: "https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=400&auto=format&fit=crop&q=80",
    isActive: true,
    category: { id: "cat-1", name: "Beverages & Coffee", color: "#d4af37" },
  },
  {
    id: "p-3",
    name: "Single Origin Cold Brew",
    namebn: "কোল্ড ব্রু",
    sku: "BEV-CLD-03",
    barcode: "8901234003",
    basePrice: "290.00",
    costPrice: "54.00",
    taxRate: "5",
    unit: "Bottle",
    stock: 32,
    imageUrl: "https://images.unsplash.com/photo-1517256064527-09c73fc73e38?w=400&auto=format&fit=crop&q=80",
    isActive: true,
    category: { id: "cat-1", name: "Beverages & Coffee", color: "#d4af37" },
  },
  {
    id: "p-4",
    name: "French Butter Croissant",
    namebn: "বাটার ক্রোয়াসাঁ",
    sku: "BAK-CRS-01",
    barcode: "8901234005",
    basePrice: "190.00",
    costPrice: "45.00",
    taxRate: "0",
    unit: "pcs",
    stock: 28,
    imageUrl: "https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400&auto=format&fit=crop&q=80",
    isActive: true,
    category: { id: "cat-2", name: "Bakery & Desserts", color: "#f59e0b" },
  },
  {
    id: "p-5",
    name: "New York Truffle Cheesecake",
    namebn: "ট্রাফল চিজকেক",
    sku: "BAK-CHK-02",
    barcode: "8901234006",
    basePrice: "420.00",
    costPrice: "110.00",
    taxRate: "5",
    unit: "Slice",
    stock: 18,
    imageUrl: "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=400&auto=format&fit=crop&q=80",
    isActive: true,
    category: { id: "cat-2", name: "Bakery & Desserts", color: "#f59e0b" },
  },
  {
    id: "p-6",
    name: "Prime Angus Beef Ribeye",
    namebn: "অ্যাঙ্গাস বিফ রিবআই",
    sku: "GRL-RBY-01",
    barcode: "8901234007",
    basePrice: "1850.00",
    costPrice: "640.00",
    taxRate: "10",
    unit: "Portion",
    stock: 14,
    imageUrl: "https://images.unsplash.com/photo-1558030006-450675393462?w=400&auto=format&fit=crop&q=80",
    isActive: true,
    category: { id: "cat-3", name: "Grills & Steaks", color: "#ef4444" },
  },
];

export default function ProductsPage() {
  const { language } = useAuthStore();
  const isBn = language === "bn";
  const queryClient = useQueryClient();

  const [productsList, setProductsList] = useState<ProductItem[]>([]);
  const [categoriesList, setCategoriesList] = useState<CategoryItem[]>(DEMO_CATEGORIES);

  const [search, setSearch] = useState("");
  const [selectedCat, setSelectedCat] = useState<string>("ALL");
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null);
  const [isAddCatOpen, setIsAddCatOpen] = useState(false);

  // New Category Form
  const [catForm, setCatForm] = useState({
    name: "",
    namebn: "",
    color: "#d4af37",
    station: "HOT_KITCHEN" as "HOT_KITCHEN" | "BARISTA" | "BAKERY",
  });

  // New Product Form
  const [prodForm, setProdForm] = useState({
    name: "",
    namebn: "",
    categoryId: "cat-1",
    sku: "",
    barcode: "",
    basePrice: "",
    costPrice: "0",
    taxRate: "5",
    unit: "pcs",
    stock: "30",
    imageUrl: "",
    recipe: [] as ProductRecipeIngredient[],
  });

  const [inventoryRawItems, setInventoryRawItems] = useState<Array<{ id: string; product: { name: string; unit: string } }>>([]);

  // Load from and persist to localStorage
  useEffect(() => {
    const reloadCatalog = () => {
      setProductsList(loadCollection<ProductItem>(STORAGE_KEYS.PRODUCTS, DEMO_PRODUCTS));
      const savedCats = loadCollection<CategoryItem>(STORAGE_KEYS.CATEGORIES, DEMO_CATEGORIES);
      if (savedCats.length > 0) {
        setCategoriesList(savedCats);
      }
      setInventoryRawItems(loadCollection<any>(STORAGE_KEYS.INVENTORY, []));
    };
    reloadCatalog();
    window.addEventListener("nexora-live-sync", reloadCatalog);
    return () => window.removeEventListener("nexora-live-sync", reloadCatalog);
  }, []);

  const saveProducts = (updated: ProductItem[]) => {
    setProductsList(updated);
    const ok = saveCollection(STORAGE_KEYS.PRODUCTS, updated);
    if (!ok) {
      toast.error(isBn ? "ব্রাউজার স্টোরেজ পূর্ণ! ছোট ছবি ব্যবহার করুন।" : "Storage limit reached! Please use a smaller image.");
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error(isBn ? "ছবির সাইজ সর্বোচ্চ ৫MB হতে হবে" : "Image size must be under 5MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 360;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL("image/jpeg", 0.75);
          setProdForm((prev) => ({ ...prev, imageUrl: compressed }));
          toast.success(isBn ? "ছবি সফলভাবে যুক্ত হয়েছে" : "Photo uploaded & optimized");
        } else {
          setProdForm((prev) => ({ ...prev, imageUrl: reader.result as string }));
          toast.success(isBn ? "ছবি সফলভাবে যুক্ত হয়েছে" : "Photo uploaded successfully");
        }
      };
      img.onerror = () => {
        setProdForm((prev) => ({ ...prev, imageUrl: reader.result as string }));
        toast.success(isBn ? "ছবি সফলভাবে যুক্ত হয়েছে" : "Photo uploaded successfully");
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const filtered = useMemo(() => {
    return productsList.filter((p) => {
      const matchCat = selectedCat === "ALL" || p.category?.id === selectedCat;
      const q = search.toLowerCase();
      const matchSearch =
        p.name.toLowerCase().includes(q) ||
        (p.namebn && p.namebn.includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.includes(q));
      return matchCat && matchSearch;
    });
  }, [productsList, selectedCat, search]);

  const openEditProduct = (prod: ProductItem) => {
    setEditingProduct(prod);
    setProdForm({
      name: prod.name,
      namebn: prod.namebn || "",
      categoryId: prod.category?.id || "cat-1",
      sku: prod.sku || "",
      barcode: prod.barcode || "",
      basePrice: prod.basePrice,
      costPrice: prod.costPrice || "0",
      taxRate: prod.taxRate || "5",
      unit: prod.unit || "pcs",
      stock: String(prod.stock ?? 30),
      imageUrl: prod.imageUrl || "",
      recipe: prod.recipe ? [...prod.recipe] : [],
    });
    setIsAddProductOpen(true);
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.name.trim() || !prodForm.basePrice) {
      toast.error(isBn ? "পণ্যের নাম ও বিক্রয়মূল্য দিন" : "Product name and price are required");
      return;
    }

    const cat = categoriesList.find((c) => c.id === prodForm.categoryId);

    if (editingProduct) {
      const updated = productsList.map((p) =>
        p.id === editingProduct.id
          ? {
              ...p,
              name: prodForm.name.trim(),
              namebn: prodForm.namebn.trim() || undefined,
              sku: prodForm.sku.trim() || p.sku,
              barcode: prodForm.barcode.trim() || p.barcode,
              basePrice: prodForm.basePrice,
              costPrice: prodForm.costPrice || "0",
              taxRate: prodForm.taxRate || "5",
              unit: prodForm.unit || "pcs",
              stock: Number(prodForm.stock) || p.stock,
              imageUrl: prodForm.imageUrl.trim() || p.imageUrl,
              category: cat ? { id: cat.id, name: cat.name, color: cat.color, station: cat.station } : p.category,
              recipe: prodForm.recipe.filter((r) => r.ingredientName.trim() && r.qty > 0),
            }
          : p
      );
      saveProducts(updated);
      setEditingProduct(null);
      setIsAddProductOpen(false);
      toast.success(isBn ? "পণ্য সফলভাবে আপডেট হয়েছে" : "Product updated successfully");
      return;
    }

    const newProd: ProductItem = {
      id: `p-${Date.now()}`,
      name: prodForm.name.trim(),
      namebn: prodForm.namebn.trim() || undefined,
      sku: prodForm.sku.trim() || `SKU-${Date.now().toString().slice(-4)}`,
      barcode: prodForm.barcode.trim() || `8901${Math.floor(100000 + Math.random() * 900000)}`,
      basePrice: prodForm.basePrice,
      costPrice: prodForm.costPrice || "0",
      taxRate: prodForm.taxRate || "5",
      unit: prodForm.unit || "pcs",
      stock: Number(prodForm.stock) || 20,
      imageUrl: prodForm.imageUrl.trim() || undefined,
      isActive: true,
      category: cat ? { id: cat.id, name: cat.name, color: cat.color, station: cat.station } : undefined,
      recipe: prodForm.recipe.filter((r) => r.ingredientName.trim() && r.qty > 0),
    };

    saveProducts([newProd, ...productsList]);
    setIsAddProductOpen(false);
    setProdForm({
      name: "",
      namebn: "",
      categoryId: "cat-1",
      sku: "",
      barcode: "",
      basePrice: "",
      costPrice: "0",
      taxRate: "5",
      unit: "pcs",
      stock: "30",
      imageUrl: "",
      recipe: [],
    });
    toast.success(isBn ? "নতুন পণ্য সফলভাবে ক্যাটালগে যুক্ত হয়েছে" : "Product created successfully");
  };

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!catForm.name.trim()) return;

    const newCat: CategoryItem = {
      id: `cat-${Date.now()}`,
      name: catForm.name.trim(),
      namebn: catForm.namebn.trim() || undefined,
      color: catForm.color,
      station: catForm.station,
      _count: { products: 0 },
    };

    const updatedCats = [...categoriesList, newCat];
    setCategoriesList(updatedCats);
    saveCollection(STORAGE_KEYS.CATEGORIES, updatedCats);
    setIsAddCatOpen(false);
    setCatForm({ name: "", namebn: "", color: "#d4af37", station: "HOT_KITCHEN" });
    toast.success(isBn ? "ক্যাটাগরি তৈরি হয়েছে" : "Category created");
  };

  const handleDeleteProduct = (id: string, name: string) => {
    saveProducts(productsList.filter((p) => p.id !== id));
    toast.success(isBn ? `${name} ক্যাটালগ থেকে মুছে ফেলা হয়েছে` : `Removed ${name} from catalog`);
  };

  const handleDownloadSampleExcel = () => {
    const sampleRows = [
      {
        Name: "Caramel Latte",
        Name_BN: "ক্যারামেল লাটে",
        Category: "Beverages & Coffee",
        Station: "BARISTA",
        Selling_Price: 320,
        Costing_Price: 75,
        Unit: "Cup",
        SKU: "BEV-LAT-01",
        Ingredients: "Coffee Beans:18:g; Fresh Milk:180:ml; Caramel Syrup:15:ml",
      },
      {
        Name: "Grilled Chicken Burger",
        Name_BN: "গ্রিলড চিকেন বার্গার",
        Category: "Grills & Steaks",
        Station: "HOT_KITCHEN",
        Selling_Price: 380,
        Costing_Price: 145,
        Unit: "pcs",
        SKU: "KIT-BRG-01",
        Ingredients: "Chicken Breast:150:g; Burger Bun:1:pcs; Cheddar Cheese:20:g",
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Products");
    XLSX.writeFile(wb, "nexora-products-template.xlsx");
    toast.success(
      isBn
        ? "স্যাম্পল এক্সেল ডাউনলোড হয়েছে! এতে প্রোডাক্ট ও ইনগ্রেডিয়েন্টস লিখে আপলোড করুন।"
        : "Sample Excel template downloaded!"
    );
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: "array" });
      const firstSheet = wb.SheetNames[0];
      if (!firstSheet) {
        toast.error(isBn ? "এক্সেল শিটে কোনো ডেটা পাওয়া যায়নি" : "No sheet found in Excel file");
        return;
      }
      const rows = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[firstSheet], { defval: "" });
      if (rows.length === 0) {
        toast.error(isBn ? "এক্সেল শিটটি খালি!" : "Excel sheet is empty!");
        return;
      }

      const pickField = (row: Record<string, any>, keys: string[]) => {
        const entries = Object.entries(row);
        for (const k of keys) {
          const found = entries.find(([rk]) => rk.trim().toLowerCase().replace(/[\s_-]+/g, "") === k);
          if (found && String(found[1]).trim() !== "") return String(found[1]).trim();
        }
        return "";
      };

      const validUnits = new Set(["g", "kg", "ml", "L", "pcs"]);
      const nextCategories = [...categoriesList];
      const nextInventory = loadCollection<any>(STORAGE_KEYS.INVENTORY, []);
      const nextProducts = [...productsList];
      let addedCount = 0;
      let updatedCount = 0;

      for (const row of rows) {
        const name = pickField(row, ["name", "productname", "itemname", "title"]);
        if (!name) continue;

        const namebn = pickField(row, ["namebn", "banglaname", "bn"]);
        const catName = pickField(row, ["category", "categoryname", "group"]) || "General";
        const stationRaw = pickField(row, ["station", "kitchenstation"]).toUpperCase();
        const station: "HOT_KITCHEN" | "BARISTA" | "BAKERY" =
          stationRaw.includes("BARISTA") || stationRaw.includes("DRINK") || stationRaw.includes("COFFEE")
            ? "BARISTA"
            : stationRaw.includes("BAKERY") || stationRaw.includes("DESSERT")
            ? "BAKERY"
            : "HOT_KITCHEN";

        const sellingRaw = pickField(row, ["sellingprice", "mainprice", "price", "baseprice", "saleprice"]);
        const costRaw = pickField(row, ["costingprice", "costprice", "cost", "makingcost"]);
        const sellingPrice = Math.max(0, parseFloat(sellingRaw.replace(/[^\d.]/g, "")) || 0).toFixed(2);
        const costPrice = Math.max(0, parseFloat(costRaw.replace(/[^\d.]/g, "")) || 0).toFixed(2);
        const unit = pickField(row, ["unit", "saleunit"]) || "pcs";
        const sku =
          pickField(row, ["sku", "code", "itemcode"]) ||
          `XLS-${Math.floor(1000 + Math.random() * 9000)}`;
        const ingredientsRaw = pickField(row, ["ingredients", "recipe", "recipeingredients", "bom"]);

        let cat = nextCategories.find((c) => c.name.trim().toLowerCase() === catName.toLowerCase());
        if (!cat) {
          cat = {
            id: `cat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
            name: catName,
            color: station === "BARISTA" ? "#d4af37" : "#10b981",
            station,
            _count: { products: 0 },
          };
          nextCategories.push(cat);
        }

        const parsedRecipe: ProductRecipeIngredient[] = [];
        if (ingredientsRaw) {
          const parts = ingredientsRaw.split(/[;|]+/).map((p) => p.trim()).filter(Boolean);
          for (const part of parts) {
            const segs = part.split(/[:,-]/).map((s) => s.trim()).filter(Boolean);
            const ingName = segs[0];
            if (!ingName) continue;
            const qty = Math.max(0.01, parseFloat(segs[1] || "1") || 1);
            const rawUnit = (segs[2] || "g").trim();
            const normalizedUnit = (validUnits.has(rawUnit)
              ? rawUnit
              : rawUnit.toLowerCase() === "l"
              ? "L"
              : "g") as ProductRecipeIngredient["unit"];

            let stockMatch = nextInventory.find(
              (s: any) => s.product?.name?.trim().toLowerCase() === ingName.toLowerCase()
            );
            if (!stockMatch) {
              stockMatch = {
                id: `stk-xls-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
                quantity: "0",
                costPerUnit: "0",
                product: {
                  name: ingName,
                  sku: `RAW-${Math.floor(100 + Math.random() * 900)}`,
                  unit: normalizedUnit,
                },
              };
              nextInventory.unshift(stockMatch);
            }
            parsedRecipe.push({
              stockItemId: stockMatch.id,
              ingredientName: stockMatch.product?.name || ingName,
              qty,
              unit: normalizedUnit,
            });
          }
        }

        const existingIdx = nextProducts.findIndex(
          (p) =>
            p.name.trim().toLowerCase() === name.toLowerCase() ||
            (p.sku && p.sku.trim().toLowerCase() === sku.toLowerCase())
        );

        const productObj: ProductItem = {
          id: existingIdx >= 0 ? nextProducts[existingIdx].id : `p-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
          name,
          namebn: namebn || (existingIdx >= 0 ? nextProducts[existingIdx].namebn : undefined),
          sku,
          basePrice: sellingPrice,
          costPrice,
          taxRate: existingIdx >= 0 ? nextProducts[existingIdx].taxRate : "5",
          unit,
          stock: existingIdx >= 0 ? nextProducts[existingIdx].stock : 30,
          imageUrl: existingIdx >= 0 ? nextProducts[existingIdx].imageUrl : undefined,
          isActive: true,
          category: { id: cat.id, name: cat.name, color: cat.color, station: cat.station },
          recipe: parsedRecipe.length > 0 ? parsedRecipe : existingIdx >= 0 ? nextProducts[existingIdx].recipe : [],
        };

        if (existingIdx >= 0) {
          nextProducts[existingIdx] = productObj;
          updatedCount++;
        } else {
          nextProducts.unshift(productObj);
          addedCount++;
        }
      }

      setCategoriesList(nextCategories);
      saveCollection(STORAGE_KEYS.CATEGORIES, nextCategories);
      saveCollection(STORAGE_KEYS.INVENTORY, nextInventory);
      saveProducts(nextProducts);
      window.dispatchEvent(new Event("nexora-inventory-updated"));

      toast.success(
        isBn
          ? `এক্সেল ইমপোর্ট সম্পন্ন! নতুন ${addedCount}টি, আপডেট ${updatedCount}টি পণ্য ও রেসিপি যুক্ত হয়েছে।`
          : `Excel imported! Added ${addedCount}, updated ${updatedCount} products with ingredients.`
      );
    } catch {
      toast.error(isBn ? "এক্সেল ফাইলটি পড়া যায়নি। স্যাম্পল ফরম্যাট চেক করুন।" : "Failed to read Excel file.");
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-navy-900/80 border border-navy-700/80 shadow-xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-gold-500 to-amber-600 flex items-center justify-center text-navy-950 shadow-lg shadow-gold-500/20">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">
              {isBn ? "পণ্য ক্যাটালগ ও ক্যাটাগরি" : "Product Catalog & Pricing Management"}
            </h1>
            <p className="text-sm text-slate-400 mt-0.5">
              {isBn
                ? "বারকোড স্ক্যানার ট্যাগ, ভ্যাট রেট, খাদ্য খরচ মার্জিন এবং দ্বিভাষিক লেবেলিং"
                : "Manage SKUs, EAN barcodes, tax classes, raw food margins & bilingual labels"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadSampleExcel}
            className="px-3.5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isBn ? "স্যাম্পল এক্সেল" : "Sample Excel"}</span>
          </button>
          <label className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{isBn ? "এক্সেল আপলোড" : "Upload Excel"}</span>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelUpload}
              className="hidden"
            />
          </label>
          <button
            onClick={() => setIsAddCatOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-700 text-slate-200 border border-navy-700 text-xs font-bold transition-all"
          >
            {isBn ? "+ নতুন ক্যাটাগরি" : "+ New Category"}
          </button>
          <button
            onClick={() => setIsAddProductOpen(true)}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-gold-500 to-gold-400 hover:from-gold-400 hover:to-gold-300 text-navy-950 font-extrabold text-xs shadow-lg shadow-gold-500/20 flex items-center gap-1.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? "+ পণ্য যুক্ত করুন" : "+ Add Product"}</span>
          </button>
        </div>
      </div>

      {/* Catalog KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-slate-400">
            {isBn ? "মোট সক্রিয় পণ্য" : "Catalog Items"}
          </span>
          <p className="text-2xl font-extrabold text-white mt-1">{productsList.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-gold-400">
            {isBn ? "ক্যাটাগরি" : "Categories"}
          </span>
          <p className="text-2xl font-extrabold text-gold-400 mt-1">{categoriesList.length}</p>
        </div>
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-emerald-400">
            {isBn ? "গড় গ্রস মার্জিন" : "Average Margin"}
          </span>
          <p className="text-2xl font-extrabold text-emerald-400 mt-1">68.4%</p>
        </div>
        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-800 text-center">
          <span className="text-[11px] uppercase font-bold text-purple-400">
            {isBn ? "বারকোড ট্র্যাকড" : "Barcode Tracked"}
          </span>
          <p className="text-2xl font-extrabold text-purple-300 mt-1">100%</p>
        </div>
      </div>

      {/* Directory & Filtering Section */}
      <section className="bg-navy-900/70 backdrop-blur-md rounded-2xl border border-navy-700/80 shadow-xl overflow-hidden">
        {/* Filter Bar */}
        <div className="p-5 border-b border-navy-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-navy-950/80 rounded-xl border border-navy-800 overflow-x-auto scrollbar-none">
            <button
              onClick={() => setSelectedCat("ALL")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all",
                selectedCat === "ALL"
                  ? "bg-gold-500 text-navy-950 shadow-sm"
                  : "text-slate-400 hover:text-white"
              )}
            >
              {isBn ? "সব পণ্য" : "All Items"}
            </button>
            {categoriesList.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCat(cat.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all",
                  selectedCat === cat.id
                    ? "bg-gold-500 text-navy-950 shadow-sm"
                    : "text-slate-400 hover:text-white"
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder={isBn ? "নাম, SKU অথবা বারকোড..." : "Search name, SKU, or barcode..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-navy-700 bg-navy-950/70 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-gold-500"
            />
          </div>
        </div>

        {/* Product Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-navy-950/60 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-navy-800">
                <th className="py-3.5 px-4">{isBn ? "পণ্য" : "Product"}</th>
                <th className="py-3.5 px-4">{isBn ? "ক্যাটাগরি" : "Category"}</th>
                <th className="py-3.5 px-4">{isBn ? "এসকেইউ ও বারকোড" : "SKU & Barcode"}</th>
                <th className="py-3.5 px-4 text-right">{isBn ? "খাদ্য খরচ" : "Food Cost"}</th>
                <th className="py-3.5 px-4 text-right">{isBn ? "বিক্রয়মূল্য" : "Selling Price"}</th>
                <th className="py-3.5 px-4 text-center">{isBn ? "মুছুন" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800/60">
              {filtered.map((prod) => (
                <tr key={prod.id} className="hover:bg-navy-800/30 transition-colors group">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      {prod.imageUrl ? (
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          className="w-10 h-10 rounded-xl object-cover border border-navy-700 flex-shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-xl bg-navy-800 border border-navy-700 flex items-center justify-center text-slate-400 flex-shrink-0">
                          <Package className="w-5 h-5 text-gold-400/70" />
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-white group-hover:text-gold-400 transition-colors">
                          {prod.name}
                        </p>
                        {prod.namebn && (
                          <p className="text-xs text-slate-400 mt-0.5">{prod.namebn}</p>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="py-3.5 px-4">
                    {prod.category ? (
                      <span className="text-xs px-2.5 py-1 rounded-full bg-navy-800 text-slate-300 border border-navy-700 font-semibold">
                        {prod.category.name}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">—</span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                    <span className="text-gold-400 font-semibold">{prod.sku}</span>
                    {prod.barcode && <span className="text-slate-500 ml-1.5">• {prod.barcode}</span>}
                  </td>

                  <td className="py-3.5 px-4 text-right font-mono text-slate-400">
                    {formatMoney(prod.costPrice)}
                  </td>

                  <td className="py-3.5 px-4 text-right font-mono font-extrabold text-gold-400 text-base">
                    {formatMoney(prod.basePrice)}
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        onClick={() => openEditProduct(prod)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-gold-400 hover:bg-gold-500/10 transition-colors"
                        title={isBn ? "পণ্য এডিট করুন" : "Edit Product"}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteProduct(prod.id, prod.name)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        title={isBn ? "পণ্য ডিলিট করুন" : "Delete Product"}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal 1: Add Product */}
      {isAddProductOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl max-w-lg w-full max-h-[92vh] flex flex-col p-4 sm:p-6 gap-4 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800 shrink-0">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Package className="w-5 h-5 text-gold-400" />
                <span>
                  {editingProduct
                    ? isBn
                      ? "পণ্য এডিট করুন"
                      : "Edit Catalog Product"
                    : isBn
                    ? "নতুন পণ্য যুক্ত করুন"
                    : "Add New Catalog Product"}
                </span>
              </h3>
              <button
                onClick={() => {
                  setIsAddProductOpen(false);
                  setEditingProduct(null);
                }}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="flex flex-col flex-1 min-h-0 gap-3">
              <div className="overflow-y-auto flex-1 pr-1 space-y-4">
              {/* Product Image Upload Box */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-gold-400" />
                    {isBn ? "পণ্যের ছবি (Image Upload)" : "Product Photo / Image"}
                  </span>
                  {prodForm.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setProdForm({ ...prodForm, imageUrl: "" })}
                      className="text-[11px] text-red-400 hover:text-red-300 font-bold"
                    >
                      {isBn ? "ছবি মুছুন" : "Remove photo"}
                    </button>
                  )}
                </label>

                <div className="flex items-center gap-4 p-3 rounded-2xl bg-navy-950 border border-navy-700/80">
                  {prodForm.imageUrl ? (
                    <img
                      src={prodForm.imageUrl}
                      alt="Product preview"
                      className="w-16 h-16 rounded-xl object-cover border border-gold-500/40 shadow-md flex-shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-navy-900 border border-dashed border-navy-700 flex flex-col items-center justify-center text-slate-400 flex-shrink-0">
                      <ImageIcon className="w-6 h-6 text-slate-500" />
                      <span className="text-[9px] mt-1 text-slate-500">No Image</span>
                    </div>
                  )}

                  <div className="flex-1 space-y-1.5">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-navy-800 hover:bg-navy-750 text-gold-400 border border-navy-700 text-xs font-bold cursor-pointer transition-all shadow-sm">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isBn ? "ছবি সিলেক্ট করুন (Upload)" : "Browse Device Image"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[10px] text-slate-400">
                      {isBn ? "JPG, PNG, WebP (সর্বোচ্চ ২MB)" : "JPG, PNG, WebP format (Max 2MB)"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    {isBn ? "পণ্যের নাম *" : "Product Name *"}
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Vanilla Cold Foam"
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm focus:outline-none focus:border-gold-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    {isBn ? "বাংলা নাম (ঐচ্ছিক)" : "Bengali Label"}
                  </label>
                  <input
                    type="text"
                    placeholder="বাংলা নাম"
                    value={prodForm.namebn}
                    onChange={(e) => setProdForm({ ...prodForm, namebn: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm focus:outline-none focus:border-gold-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    {isBn ? "ক্যাটাগরি" : "Category"}
                  </label>
                  <select
                    value={prodForm.categoryId}
                    onChange={(e) => setProdForm({ ...prodForm, categoryId: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm focus:outline-none focus:border-gold-500"
                  >
                    {categoriesList.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    {isBn ? "বিক্রয়মূল্য (৳) *" : "Selling Price (৳) *"}
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="0.00"
                    value={prodForm.basePrice}
                    onChange={(e) => setProdForm({ ...prodForm, basePrice: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono font-bold text-sm focus:outline-none focus:border-gold-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    {isBn ? "কাঁচামাল খরচ (Cost) ৳" : "Cost Price (৳)"}
                  </label>
                  <input
                    type="number"
                    placeholder="0.00"
                    value={prodForm.costPrice}
                    onChange={(e) => setProdForm({ ...prodForm, costPrice: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono text-sm focus:outline-none focus:border-gold-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1">
                    {isBn ? "ভ্যাট ট্যাক্স রেট (%)" : "Tax Rate (%)"}
                  </label>
                  <input
                    type="number"
                    placeholder="5"
                    value={prodForm.taxRate}
                    onChange={(e) => setProdForm({ ...prodForm, taxRate: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white font-mono text-sm focus:outline-none focus:border-gold-500"
                  />
                </div>
              </div>

              {/* Recipe / Ingredients (Auto-deducted from Inventory on POS sale) */}
              <div className="p-3.5 rounded-xl bg-navy-950/70 border border-navy-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-gold-400">
                      {isBn ? "রেসিপি / ব্যবহৃত উপকরণ (POS সেলে অটো স্টক কাটবে)" : "Recipe / Ingredients Used per 1 Sale (BOM)"}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {isBn ? "POS-এ শুধু নাম ও দাম দেখাবে, কিন্তু সেল হলে স্টক থেকে এই পরিমাণ কাটবে" : "Hidden on POS screen — auto-deducts from Inventory when sold"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setProdForm((f) => ({
                        ...f,
                        recipe: [
                          ...f.recipe,
                          { stockItemId: "", ingredientName: "", qty: 0, unit: "g" },
                        ],
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-gold-500/15 hover:bg-gold-500 text-gold-400 hover:text-navy-950 text-[11px] font-bold border border-gold-500/30 transition-all"
                  >
                    + {isBn ? "উপকরণ যোগ" : "Add Ingredient"}
                  </button>
                </div>

                {prodForm.recipe.length === 0 ? (
                  <p className="text-[11px] text-slate-500 italic">
                    {isBn ? "কোনো উপকরণ যুক্ত করা হয়নি (ঐচ্ছিক)" : "No ingredients added yet (optional)"}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {prodForm.recipe.map((ing, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-6">
                          {inventoryRawItems.length > 0 ? (
                            <select
                              value={ing.stockItemId || ""}
                              onChange={(e) => {
                                const sel = inventoryRawItems.find((s) => s.id === e.target.value);
                                setProdForm((f) => ({
                                  ...f,
                                  recipe: f.recipe.map((item, i) =>
                                    i === idx
                                      ? {
                                          ...item,
                                          stockItemId: sel?.id || "",
                                          ingredientName: sel?.product?.name || item.ingredientName,
                                        }
                                      : item
                                  ),
                                }));
                              }}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-navy-700 bg-navy-900 text-white text-xs"
                            >
                              <option value="">{isBn ? "-- স্টক উপকরণ বাছুন --" : "-- Select Stock Item --"}</option>
                              {inventoryRawItems.map((s) => (
                                <option key={s.id} value={s.id}>
                                  {s.product.name} ({s.product.unit})
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              placeholder={isBn ? "উপকরণের নাম" : "Ingredient name"}
                              value={ing.ingredientName}
                              onChange={(e) =>
                                setProdForm((f) => ({
                                  ...f,
                                  recipe: f.recipe.map((item, i) =>
                                    i === idx ? { ...item, ingredientName: e.target.value } : item
                                  ),
                                }))
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-navy-700 bg-navy-900 text-white text-xs"
                            />
                          )}
                        </div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            step="any"
                            placeholder="Qty"
                            value={ing.qty || ""}
                            onChange={(e) =>
                              setProdForm((f) => ({
                                ...f,
                                recipe: f.recipe.map((item, i) =>
                                  i === idx ? { ...item, qty: parseFloat(e.target.value) || 0 } : item
                                ),
                              }))
                            }
                            className="w-full px-2 py-1.5 rounded-lg border border-navy-700 bg-navy-900 text-white font-mono text-xs"
                          />
                        </div>
                        <div className="col-span-2">
                          <select
                            value={ing.unit}
                            onChange={(e) =>
                              setProdForm((f) => ({
                                ...f,
                                recipe: f.recipe.map((item, i) =>
                                  i === idx ? { ...item, unit: e.target.value as any } : item
                                ),
                              }))
                            }
                            className="w-full px-1.5 py-1.5 rounded-lg border border-navy-700 bg-navy-900 text-white text-xs"
                          >
                            <option value="g">g</option>
                            <option value="ml">ml</option>
                            <option value="pcs">pcs</option>
                            <option value="kg">kg</option>
                            <option value="L">L</option>
                          </select>
                        </div>
                        <div className="col-span-1 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              setProdForm((f) => ({
                                ...f,
                                recipe: f.recipe.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1 text-red-400 hover:text-red-300"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-navy-800 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddProductOpen(false);
                    setEditingProduct(null);
                  }}
                  className="px-4 py-2.5 rounded-xl text-slate-400 hover:text-white text-sm"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-sm font-bold shadow-lg shadow-gold-500/20"
                >
                  {editingProduct
                    ? isBn
                      ? "আপডেট করুন"
                      : "Save Changes"
                    : isBn
                    ? "সংরক্ষণ করুন"
                    : "Add to Catalog"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Add Category */}
      {isAddCatOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-navy-900 border border-navy-700 rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-navy-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Tag className="w-5 h-5 text-gold-400" />
                <span>{isBn ? "নতুন ক্যাটাগরি তৈরি" : "Create Category"}</span>
              </h3>
              <button onClick={() => setIsAddCatOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "ক্যাটাগরি নাম *" : "Category Name *"}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Seafood & Grills"
                  value={catForm.name}
                  onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "KOT রাউটিং স্টেশন (কোথায় যাবে) *" : "KOT Routing Station *"}
                </label>
                <select
                  value={catForm.station}
                  onChange={(e) =>
                    setCatForm({
                      ...catForm,
                      station: e.target.value as "HOT_KITCHEN" | "BARISTA" | "BAKERY",
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-navy-700 bg-navy-950 text-white text-sm"
                >
                  <option value="HOT_KITCHEN">
                    {isBn ? "মেইন কিচেন (KDS - Hot Kitchen)" : "Hot Kitchen (KDS)"}
                  </option>
                  <option value="BARISTA">
                    {isBn ? "বারিস্তা / কফি ও পানীয় (BDS)" : "Barista / Beverage Bar (BDS)"}
                  </option>
                  <option value="BAKERY">
                    {isBn ? "বেকারি ও ডেজার্ট (KDS - Bakery)" : "Bakery & Pastry (KDS)"}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                  {isBn ? "রং / থিম কালার" : "Theme Color"}
                </label>
                <input
                  type="color"
                  value={catForm.color}
                  onChange={(e) => setCatForm({ ...catForm, color: e.target.value })}
                  className="h-10 w-full rounded-xl bg-navy-950 border border-navy-700 cursor-pointer p-1"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-navy-800">
                <button
                  type="button"
                  onClick={() => setIsAddCatOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-slate-400 hover:text-white text-sm"
                >
                  {isBn ? "বাতিল" : "Cancel"}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gold-500 hover:bg-gold-400 text-navy-950 text-sm font-bold shadow-lg shadow-gold-500/20"
                >
                  {isBn ? "তৈরি করুন" : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
