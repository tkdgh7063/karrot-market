"use client";

import Button from "@/components/button";
import Input from "@/components/input";
import { ALLOWED_TYPES, MAX_FILE_SIZE } from "@/lib/constants";
import { PhotoIcon } from "@heroicons/react/24/solid";
import { useActionState, useEffect, useState } from "react";
import { uploadNewProduct } from "./actions";

export default function NewProduct() {
  const [state, action] = useActionState(uploadNewProduct, null);
  const [preview, setPreview] = useState<string | null>(null);
  const onImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const {
      target: { files },
    } = e;
    if (!files) return;

    const file = files[0];
    if (!ALLOWED_TYPES.includes(file.type)) return;
    if (file.size > MAX_FILE_SIZE) return;

    const url = URL.createObjectURL(file);
    setPreview(url);
  };

  useEffect(() => {
    if (state?.fieldErrors && preview) {
      URL.revokeObjectURL(preview);
      setPreview(null);
    }
  }, [state]);

  return (
    <form action={action} className="flex flex-col gap-5 p-5">
      <h1 className="text-2xl">New Product</h1>
      <Input
        name="title"
        placeholder="Title"
        type="text"
        errors={state?.fieldErrors.title}
        required
      />
      <Input
        name="price"
        placeholder="Price"
        type="number"
        min={0}
        onChange={(e) => {
          const value = Number(e.target.value);
          if (value < 0) return;
          e.target.value = value.toString();
        }}
        errors={state?.fieldErrors.price}
        required
      />
      <Input
        name="description"
        placeholder="Description"
        type="text"
        errors={state?.fieldErrors.description}
        required
      />
      <label
        htmlFor="photo"
        style={preview ? { backgroundImage: `url(${preview})` } : undefined}
        className={`flex aspect-square cursor-pointer flex-col items-center justify-center rounded-md border-2 border-dashed border-neutral-400 bg-cover bg-center text-neutral-400 ${preview ? "border-none" : null}`}
      >
        {preview ? null : (
          <>
            <PhotoIcon className="h-32" />
            <div className="text-lg font-semibold">
              Upload a photo
              {state?.fieldErrors.photo}
            </div>
          </>
        )}
      </label>
      <input
        onChange={onImageUpload}
        type="file"
        name="photo"
        id="photo"
        accept="image/*"
        hidden
        required
      />
      <Button text="Upload Product" />
    </form>
  );
}
