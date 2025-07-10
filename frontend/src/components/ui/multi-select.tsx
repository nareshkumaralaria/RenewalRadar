import * as React from "react"
import { X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

interface MultiSelectProps {
    values: string[]
    onValuesChange: (values: string[]) => void
    placeholder?: string
    className?: string
    suggestions?: string[]
}

export function MultiSelect({
    values,
    onValuesChange,
    placeholder = "Add item...",
    className,
    suggestions = []
}: MultiSelectProps) {
    const [inputValue, setInputValue] = React.useState("")
    const [showSuggestions, setShowSuggestions] = React.useState(false)

    const filteredSuggestions = suggestions.filter(
        suggestion =>
            suggestion.toLowerCase().includes(inputValue.toLowerCase()) &&
            !values.includes(suggestion)
    )

    const addValue = (value: string) => {
        const trimmedValue = value.trim()
        if (trimmedValue && !values.includes(trimmedValue)) {
            onValuesChange([...values, trimmedValue])
            setInputValue("")
            setShowSuggestions(false)
        }
    }

    const removeValue = (valueToRemove: string) => {
        onValuesChange(values.filter(value => value !== valueToRemove))
    }

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === "Enter") {
            e.preventDefault()
            addValue(inputValue)
        } else if (e.key === "Backspace" && !inputValue && values.length > 0) {
            removeValue(values[values.length - 1])
        }
    }

    return (
        <div className={cn("space-y-2", className)}>
            <div className="relative">
                <Input
                    value={inputValue}
                    onChange={(e) => {
                        setInputValue(e.target.value)
                        setShowSuggestions(true)
                    }}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setShowSuggestions(true)}
                    onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                    placeholder={placeholder}
                />

                {showSuggestions && filteredSuggestions.length > 0 && (
                    <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-40 overflow-y-auto">
                        {filteredSuggestions.map((suggestion, index) => (
                            <button
                                key={index}
                                type="button"
                                className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100 focus:outline-none"
                                onClick={() => addValue(suggestion)}
                            >
                                {suggestion}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {values.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {values.map((value, index) => (
                        <Badge key={index} variant="secondary" className="flex items-center gap-1">
                            {value}
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => removeValue(value)}
                                className="h-4 w-4 p-0 hover:bg-transparent"
                            >
                                <X className="h-3 w-3" />
                            </Button>
                        </Badge>
                    ))}
                </div>
            )}
        </div>
    )
}