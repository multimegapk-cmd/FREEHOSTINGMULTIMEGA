            color,
            variantLabel,
          },
        ];
      });

      if (added) {
        showToast(`${product.name} added to your bag.`);
      }
      return added;
    },
    [showToast],
  );

  const updateBagQty = useCallback(
    (key: string, quantity: number) => {
      setBagItems((prev) => {
        if (quantity <= 0) {
          return prev.filter((i) => i.key !== key);
        }
        return prev.map((item) => {
          if (item.key !== key) return item;
          if (quantity > item.maxStock) {
            showToast(`Only ${item.maxStock} unit(s) available in stock.`, 'error');
            return { ...item, quantity: item.maxStock };
          }
          return { ...item, quantity };
        });
      });
    },
    [showToast],
  );

  const removeFromBag = useCallback((key: string) => {
    setBagItems((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearBag = useCallback(() => {
    setBagItems([]);
  }, []);

  const bagCount = useMemo(
    () => bagItems.reduce((sum, item) => sum + item.quantity, 0),
    [bagItems],
  );

  const bagTotal = useMemo(
    () => bagItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    [bagItems],
  );

  const value: StoreContextValue = {
    currentPath,
    currentSearch,
    navigate,
    bootstrapLoaded,
    bootstrapError,
    refreshBootstrap,
    settings: bootstrap.settings,
    categories: bootstrap.categories,
    heroSlides: bootstrap.heroSlides,
    sections: bootstrap.sections,
    banners: bootstrap.banners,
    activeSales: bootstrap.activeSales,
    pages: bootstrap.pages,
    bagItems,
    bagCount,
    bagTotal,
    bagOpen,
    setBagOpen,
    addToBag,
    updateBagQty,
    removeFromBag,
    clearBag,
    toasts,
    showToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
